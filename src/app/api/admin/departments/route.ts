import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, withTransaction } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getScopedUnitIds, getUserActiveRoles, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const createDeptSchema = z.object({
  facultyId: pgUuid('Select a faculty'),
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().min(2).max(20).transform((s) => s.toUpperCase()),
  officialWebsiteUrl: z.string().trim().url().nullable().optional().or(z.literal('')),
  sourceUrl: z.string().trim().url().nullable().optional().or(z.literal('')),
})

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const roles = await getUserActiveRoles(user.id)
    const isAuditor = roles.some((r) => r.role_key === 'auditor')
    const globalScope = superAdmin || isAuditor
    const scopedUnitIds = await getScopedUnitIds(user.id, ['department_admin', 'facility_admin'])

    if (!globalScope && scopedUnitIds.length === 0) {
      throw AppError.forbidden('Department overview requires administrator privileges.')
    }

    const scopeParams = globalScope ? [] : [scopedUnitIds]
    const roomAccessCondition = globalScope
      ? ''
      : `WHERE (
           r.owner_unit_id = ANY($1::uuid[])
           OR EXISTS (
             SELECT 1 FROM public.approval_workflow_steps aws
             WHERE aws.workflow_id = r.approval_workflow_id
               AND aws.is_active = TRUE
               AND aws.approver_scope_unit_id = ANY($1::uuid[])
           )
         )`

    const [deptsRes, facultiesRes, unitsRes, roomsRes, assignmentsRes, bookingStatsRes, pendingReqsRes] =
      await Promise.all([
        query(
          `SELECT d.*, f.name AS faculty_name, f.code AS faculty_code
           FROM public.departments d
           JOIN public.faculties f ON f.id = d.faculty_id
           ${
             globalScope
               ? ''
               : 'WHERE d.id IN (SELECT department_id FROM public.facility_units WHERE id = ANY($1::uuid[]) AND department_id IS NOT NULL)'
           }
           ORDER BY d.name ASC`,
          scopeParams
        ),
        query(
          `SELECT id, name, code
           FROM public.faculties
           WHERE is_active = TRUE
           ${
             globalScope
               ? ''
               : 'AND id IN (SELECT DISTINCT d.faculty_id FROM public.departments d JOIN public.facility_units fu ON fu.department_id = d.id WHERE fu.id = ANY($1::uuid[]))'
           }
           ORDER BY name ASC`,
          scopeParams
        ),
        query(
          `SELECT id, name, unit_type, department_id
           FROM public.facility_units
           WHERE is_active = TRUE
           ${globalScope ? '' : 'AND id = ANY($1::uuid[])'}
           ORDER BY name ASC`,
          scopeParams
        ),
        query(
          `SELECT id, owner_unit_id, name, room_code, booking_enabled
           FROM public.rooms
           WHERE is_active = TRUE
           ${globalScope ? '' : 'AND owner_unit_id = ANY($1::uuid[])'}`,
          scopeParams
        ),
        query(
          `SELECT ra.id, ra.user_id, ra.role_key, ra.scope_type, ra.scope_id, ra.valid_from,
                  jsonb_build_object('id', p.id, 'full_name', p.full_name, 'email_normalized', p.email_normalized) AS profiles
           FROM public.role_assignments ra
           JOIN public.profiles p ON p.id = ra.user_id
           WHERE ra.role_key = 'department_admin' AND ra.revoked_at IS NULL
           ${globalScope ? '' : 'AND ra.scope_id = ANY($1::uuid[])'}
           ORDER BY ra.created_at DESC`,
          scopeParams
        ),
        query<{ booked_count: number; in_process_count: number; pending_requests_count: number }>(
          `SELECT
             (
               SELECT COUNT(*)::int
               FROM public.confirmed_bookings cb
               JOIN public.rooms r ON r.id = cb.room_id
               ${roomAccessCondition ? `${roomAccessCondition} AND` : 'WHERE'} cb.status = 'confirmed' AND cb.end_at >= NOW()
             ) AS booked_count,
             (
               SELECT COUNT(*)::int
               FROM public.booking_requests br
               JOIN public.rooms r ON r.id = br.room_id
               ${roomAccessCondition ? `${roomAccessCondition} AND` : 'WHERE'} br.status IN ('submitted', 'under_review', 'changes_requested')
             ) AS in_process_count,
             (
               SELECT COUNT(*)::int
               FROM public.booking_requests br
               JOIN public.rooms r ON r.id = br.room_id
               ${roomAccessCondition ? `${roomAccessCondition} AND` : 'WHERE'} br.status IN ('submitted', 'under_review')
             ) AS pending_requests_count`,
          scopeParams
        ),
        query(
          `SELECT br.id, br.request_code, br.event_title, br.status, br.start_at,
                  br.payment_status, br.applicant_contact_snapshot,
                  r.name AS room_name, r.room_code
           FROM public.booking_requests br
           JOIN public.rooms r ON r.id = br.room_id
           ${roomAccessCondition ? `${roomAccessCondition} AND` : 'WHERE'} br.status IN ('submitted', 'under_review')
           ORDER BY br.submitted_at ASC NULLS LAST
           LIMIT 6`,
          scopeParams
        ),
      ])

    const statsRow = bookingStatsRes.rows[0]

    return NextResponse.json({
      departments: deptsRes.rows,
      faculties: facultiesRes.rows,
      facilityUnits: unitsRes.rows,
      rooms: roomsRes.rows,
      assignments: assignmentsRes.rows,
      bookingStats: {
        bookedCount: statsRow?.booked_count ?? 0,
        inProcessCount: statsRow?.in_process_count ?? 0,
        pendingRequestsCount: statsRow?.pending_requests_count ?? 0,
      },
      pendingRequests: pendingReqsRes.rows,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Only Super Admins can create departments.')
    }

    const body = await request.json()
    const parsed = createDeptSchema.parse(body)

    const created = await withTransaction(async (client) => {
      const deptRes = await client.query<{ id: string }>(
        `INSERT INTO public.departments (
           faculty_id, name, code, official_website_url, needs_admin_review, source_url, source_checked_at
         ) VALUES ($1, $2, $3, $4, FALSE, $5, NOW())
         RETURNING id`,
        [
          parsed.facultyId,
          parsed.name,
          parsed.code,
          parsed.officialWebsiteUrl || null,
          parsed.sourceUrl || null,
        ]
      )
      const deptId = deptRes.rows[0].id

      await client.query(
        `INSERT INTO public.facility_units (name, unit_type, department_id, is_active)
         VALUES ($1, 'department', $2, TRUE)`,
        [`Department of ${parsed.name}`, deptId]
      )

      return deptId
    })

    await recordAuditEvent({
      actorId: user.id,
      action: 'department.created',
      entityType: 'department',
      entityId: created,
      changesAfter: parsed,
    })

    return NextResponse.json({ id: created }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}
