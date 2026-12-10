import { NextResponse } from 'next/server'
import { withUserContext } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getScopedUnitIds, getUserActiveRoles, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const roles = await getUserActiveRoles(user.id)
    const canApprove =
      superAdmin ||
      roles.some((r) => ['approver', 'department_admin', 'facility_admin'].includes(r.role_key))

    if (!canApprove) {
      throw AppError.forbidden('Approver privileges required.')
    }

    const scopedUnitIds = await getScopedUnitIds(user.id, ['approver', 'department_admin', 'facility_admin'])

    const rows = await withUserContext(user.id, async (client) => {
      let sql = `
        SELECT br.id, br.request_code, br.event_title, br.status, br.booking_mode,
               br.start_at, br.end_at, br.submitted_at, br.current_step_order, br.payment_status,
               br.applicant_contact_snapshot, br.organization_snapshot,
               jsonb_build_object('name', r.name, 'room_code', r.room_code, 'owner_unit_id', r.owner_unit_id) AS rooms,
               public.can_act_on_request(br.id) AS "canAct"
        FROM public.booking_requests br
        JOIN public.rooms r ON r.id = br.room_id
        WHERE br.status IN ('submitted', 'under_review')
      `
      const params: unknown[] = []
      if (!superAdmin) {
        sql += ` AND (
          r.owner_unit_id = ANY($1::uuid[])
          OR EXISTS (
            SELECT 1 FROM public.approval_workflow_steps aws
            WHERE aws.workflow_id = r.approval_workflow_id
              AND aws.is_active = TRUE
              AND aws.approver_scope_unit_id = ANY($1::uuid[])
          )
        )`
        params.push(scopedUnitIds)
      }
      sql += ` ORDER BY br.submitted_at ASC NULLS LAST`

      const res = await client.query(sql, params)
      return res.rows
    })

    return NextResponse.json({ requests: rows })
  } catch (err) {
    return handleApiError(err)
  }
}
