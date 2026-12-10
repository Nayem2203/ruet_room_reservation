import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import {
  canManageRoom,
  getScopedUnitIds,
  getUserActiveRoles,
  isSuperAdmin,
} from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const createRoomSchema = z.object({
  roomCode: z.string().trim().min(2).max(50).transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(2000).nullable().optional(),
  roomType: z.enum([
    'classroom',
    'seminar_room',
    'conference_room',
    'exam_hall',
    'laboratory',
    'jury_room',
    'auditorium',
    'event_space',
    'other',
  ]),
  building: z.string().trim().min(1).max(120),
  floor: z.string().trim().min(1).max(50),
  mapLocation: z.string().trim().max(300).nullable().optional(),
  capacity: z.coerce.number().int().min(1),
  ownerUnitId: pgUuid('Select an owner unit'),
  approvalWorkflowId: pgUuid('Invalid workflow').nullable().optional(),
  visibility: z.enum(['public', 'authenticated', 'private']).optional().default('public'),
  minDurationMinutes: z.coerce.number().int().min(5).optional().default(30),
  maxDurationMinutes: z.coerce.number().int().min(5).optional().default(480),
  bufferBeforeMinutes: z.coerce.number().int().min(0).optional().default(0),
  bufferAfterMinutes: z.coerce.number().int().min(0).optional().default(0),
  advanceBookingDays: z.coerce.number().int().min(1).optional().default(30),
  cancellationPolicy: z.string().trim().max(500).nullable().optional(),
})

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const scopedUnitIds = await getScopedUnitIds(user.id, ['department_admin', 'facility_admin'])
    const roles = await getUserActiveRoles(user.id)

    if (!superAdmin && scopedUnitIds.length === 0) {
      throw AppError.forbidden('Room management requires Department Admin, Facility Admin, or Super Admin access.')
    }

    const scopeFilter = superAdmin ? '' : 'WHERE r.owner_unit_id = ANY($1::uuid[])'
    const scopeParams = superAdmin ? [] : [scopedUnitIds]

    const [roomsRes, unitsRes, workflowsRes, templatesRes] = await Promise.all([
      query(
        `SELECT r.*,
                jsonb_build_object('id', fu.id, 'name', fu.name, 'unit_type', fu.unit_type) AS facility_units,
                CASE WHEN aw.id IS NULL THEN NULL ELSE jsonb_build_object('id', aw.id, 'name', aw.name) END AS workflow,
                EXISTS (
                  SELECT 1 FROM public.application_templates atp
                  WHERE atp.owner_unit_id = r.owner_unit_id AND atp.is_active = TRUE
                ) AS has_template
         FROM public.rooms r
         JOIN public.facility_units fu ON fu.id = r.owner_unit_id
         LEFT JOIN public.approval_workflows aw ON aw.id = r.approval_workflow_id
         ${scopeFilter}
         ORDER BY r.room_code ASC`,
        scopeParams
      ),
      superAdmin
        ? query('SELECT id, name, unit_type FROM public.facility_units WHERE is_active = TRUE ORDER BY name ASC')
        : query(
            'SELECT id, name, unit_type FROM public.facility_units WHERE is_active = TRUE AND id = ANY($1::uuid[]) ORDER BY name ASC',
            [scopedUnitIds]
          ),
      superAdmin
        ? query('SELECT id, name, owner_unit_id FROM public.approval_workflows WHERE is_active = TRUE ORDER BY name ASC')
        : query(
            'SELECT id, name, owner_unit_id FROM public.approval_workflows WHERE is_active = TRUE AND owner_unit_id = ANY($1::uuid[]) ORDER BY name ASC',
            [scopedUnitIds]
          ),
      superAdmin
        ? query('SELECT id, name, owner_unit_id FROM public.application_templates WHERE is_active = TRUE')
        : query(
            'SELECT id, name, owner_unit_id FROM public.application_templates WHERE is_active = TRUE AND owner_unit_id = ANY($1::uuid[])',
            [scopedUnitIds]
          ),
    ])

    return NextResponse.json({
      rooms: roomsRes.rows,
      units: unitsRes.rows,
      workflows: workflowsRes.rows,
      templates: templatesRes.rows,
      isSuperAdmin: superAdmin,
      roles: roles.map((r) => r.role_key),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const body = await request.json()
    const parsed = createRoomSchema.parse(body)

    if (!(await canManageRoom(user.id, parsed.ownerUnitId))) {
      throw AppError.forbidden(
        'You can only add rooms to facility units you administer.',
        'AUTHORITY_SCOPE_DENIED'
      )
    }

    let workflowId = parsed.approvalWorkflowId || null
    if (!workflowId) {
      const defaultWf = await queryOne<{ id: string }>(
        `SELECT id FROM public.approval_workflows
         WHERE owner_unit_id = $1 AND is_active = TRUE
         ORDER BY created_at ASC LIMIT 1`,
        [parsed.ownerUnitId]
      )
      workflowId = defaultWf?.id ?? null
    }

    const room = await queryOne<{ id: string }>(
      `INSERT INTO public.rooms (
         room_code, name, description, room_type, building, floor, map_location,
         capacity, owner_unit_id, approval_workflow_id, visibility, booking_enabled,
         min_duration_minutes, max_duration_minutes, buffer_before_minutes, buffer_after_minutes,
         advance_booking_days, cancellation_policy
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, FALSE, $12, $13, $14, $15, $16, $17)
       RETURNING *`,
      [
        parsed.roomCode,
        parsed.name,
        parsed.description || null,
        parsed.roomType,
        parsed.building,
        parsed.floor,
        parsed.mapLocation || null,
        parsed.capacity,
        parsed.ownerUnitId,
        workflowId,
        parsed.visibility,
        parsed.minDurationMinutes,
        parsed.maxDurationMinutes,
        parsed.bufferBeforeMinutes,
        parsed.bufferAfterMinutes,
        parsed.advanceBookingDays,
        parsed.cancellationPolicy || null,
      ]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'room.created',
      entityType: 'room',
      entityId: room!.id,
      changesAfter: { room_code: parsed.roomCode, owner_unit_id: parsed.ownerUnitId },
    })

    return NextResponse.json({ room }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}
