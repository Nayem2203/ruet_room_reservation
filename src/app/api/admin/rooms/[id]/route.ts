import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageRoom, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const patchRoomSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  roomType: z
    .enum([
      'classroom',
      'seminar_room',
      'conference_room',
      'exam_hall',
      'laboratory',
      'jury_room',
      'auditorium',
      'event_space',
      'other',
    ])
    .optional(),
  building: z.string().trim().min(1).max(120).optional(),
  floor: z.string().trim().min(1).max(50).optional(),
  mapLocation: z.string().trim().max(300).nullable().optional(),
  capacity: z.coerce.number().int().min(1).optional(),
  ownerUnitId: pgUuid().optional(),
  approvalWorkflowId: pgUuid().nullable().optional(),
  isActive: z.boolean().optional(),
  visibility: z.enum(['public', 'authenticated', 'private']).optional(),
  bookingEnabled: z.boolean().optional(),
  minDurationMinutes: z.coerce.number().int().min(5).optional(),
  maxDurationMinutes: z.coerce.number().int().min(5).optional(),
  bufferBeforeMinutes: z.coerce.number().int().min(0).optional(),
  bufferAfterMinutes: z.coerce.number().int().min(0).optional(),
  advanceBookingDays: z.coerce.number().int().min(1).optional(),
  cancellationPolicy: z.string().trim().max(500).nullable().optional(),
})

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const room = await queryOne<{ id: string; owner_unit_id: string }>(
      `SELECT r.*, jsonb_build_object('id', fu.id, 'name', fu.name, 'unit_type', fu.unit_type) AS facility_units
       FROM public.rooms r
       JOIN public.facility_units fu ON fu.id = r.owner_unit_id
       WHERE r.id = $1 LIMIT 1`,
      [id]
    )

    if (!room) throw AppError.notFound('Room not found')
    if (!(await canManageRoom(user.id, room.owner_unit_id))) {
      throw AppError.forbidden('You cannot manage rooms outside your assigned unit.', 'AUTHORITY_SCOPE_DENIED')
    }

    const [facilitiesRes, rulesRes, blocksRes, catalogRes, workflowsRes, unitsRes] = await Promise.all([
      query(
        `SELECT rf.*, fc.name AS facility_name, fc.category, fc.unit_label
         FROM public.room_facilities rf
         JOIN public.facility_catalog fc ON fc.id = rf.facility_id
         WHERE rf.room_id = $1
         ORDER BY fc.name ASC`,
        [id]
      ),
      query(
        `SELECT id, day_of_week, start_time::text, end_time::text, is_available, effective_from, effective_until
         FROM public.room_availability_rules
         WHERE room_id = $1
         ORDER BY day_of_week ASC, start_time ASC`,
        [id]
      ),
      query(
        `SELECT id, start_at, end_at, reason, block_type, created_at
         FROM public.room_blocks
         WHERE room_id = $1
         ORDER BY start_at DESC`,
        [id]
      ),
      query('SELECT id, name, category, unit_label FROM public.facility_catalog WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, name, owner_unit_id FROM public.approval_workflows WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, name, unit_type FROM public.facility_units WHERE is_active = TRUE ORDER BY name ASC'),
    ])

    return NextResponse.json({
      room,
      facilities: facilitiesRes.rows,
      availabilityRules: rulesRes.rows,
      blocks: blocksRes.rows,
      facilityCatalog: catalogRes.rows,
      workflows: workflowsRes.rows,
      units: unitsRes.rows,
      isSuperAdmin: await isSuperAdmin(user.id),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const existing = await queryOne<{ id: string; owner_unit_id: string; booking_enabled: boolean }>(
      'SELECT id, owner_unit_id, booking_enabled FROM public.rooms WHERE id = $1 LIMIT 1',
      [id]
    )
    if (!existing) throw AppError.notFound('Room not found')

    if (!(await canManageRoom(user.id, existing.owner_unit_id))) {
      throw AppError.forbidden('You cannot modify rooms outside your assigned unit.', 'AUTHORITY_SCOPE_DENIED')
    }

    const body = await request.json()
    const parsed = patchRoomSchema.parse(body)

    if (parsed.ownerUnitId && parsed.ownerUnitId !== existing.owner_unit_id) {
      if (!(await isSuperAdmin(user.id))) {
        throw AppError.forbidden('Only Super Admins can transfer room ownership to another unit.')
      }
    }

    const updated = await queryOne(
      `UPDATE public.rooms
       SET name = COALESCE($2, name),
           description = CASE WHEN $3::boolean THEN $4 ELSE description END,
           room_type = COALESCE($5, room_type),
           building = COALESCE($6, building),
           floor = COALESCE($7, floor),
           map_location = CASE WHEN $8::boolean THEN $9 ELSE map_location END,
           capacity = COALESCE($10, capacity),
           owner_unit_id = COALESCE($11, owner_unit_id),
           approval_workflow_id = CASE WHEN $12::boolean THEN $13 ELSE approval_workflow_id END,
           is_active = COALESCE($14, is_active),
           visibility = COALESCE($15, visibility),
           booking_enabled = COALESCE($16, booking_enabled),
           min_duration_minutes = COALESCE($17, min_duration_minutes),
           max_duration_minutes = COALESCE($18, max_duration_minutes),
           buffer_before_minutes = COALESCE($19, buffer_before_minutes),
           buffer_after_minutes = COALESCE($20, buffer_after_minutes),
           advance_booking_days = COALESCE($21, advance_booking_days),
           cancellation_policy = CASE WHEN $22::boolean THEN $23 ELSE cancellation_policy END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        id,
        parsed.name ?? null,
        parsed.description !== undefined,
        parsed.description ?? null,
        parsed.roomType ?? null,
        parsed.building ?? null,
        parsed.floor ?? null,
        parsed.mapLocation !== undefined,
        parsed.mapLocation ?? null,
        parsed.capacity ?? null,
        parsed.ownerUnitId ?? null,
        parsed.approvalWorkflowId !== undefined,
        parsed.approvalWorkflowId ?? null,
        parsed.isActive ?? null,
        parsed.visibility ?? null,
        parsed.bookingEnabled ?? null,
        parsed.minDurationMinutes ?? null,
        parsed.maxDurationMinutes ?? null,
        parsed.bufferBeforeMinutes ?? null,
        parsed.bufferAfterMinutes ?? null,
        parsed.advanceBookingDays ?? null,
        parsed.cancellationPolicy !== undefined,
        parsed.cancellationPolicy ?? null,
      ]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'room.updated',
      entityType: 'room',
      entityId: id,
      changesBefore: { booking_enabled: existing.booking_enabled, owner_unit_id: existing.owner_unit_id },
      changesAfter: parsed,
    })

    return NextResponse.json({ room: updated })
  } catch (err) {
    return handleApiError(err)
  }
}
