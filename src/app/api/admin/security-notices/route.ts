import { NextResponse } from 'next/server'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getScopedUnitIds, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

const SECURITY_OFFICE_UNIT_ID = 'c0000001-0000-0000-0000-000000000023'

async function hasSecurityOfficeAccess(userId: string): Promise<boolean> {
  if (await isSuperAdmin(userId)) return true
  const scopedUnitIds = await getScopedUnitIds(userId, ['department_admin', 'facility_admin', 'approver'])
  if (scopedUnitIds.length === 0) return false
  if (scopedUnitIds.includes(SECURITY_OFFICE_UNIT_ID)) return true

  const match = await queryOne<{ id: string }>(
    `SELECT id FROM public.facility_units
     WHERE id = ANY($1::uuid[]) AND name ILIKE '%Security Office%'
     LIMIT 1`,
    [scopedUnitIds]
  )
  return Boolean(match)
}

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    if (!(await hasSecurityOfficeAccess(user.id))) {
      throw AppError.forbidden('Security Office requisitions are restricted to RUET Security Office administrators.')
    }

    const { rows } = await query<{
      id: string
      request_code: string
      event_title: string
      booking_mode: 'individual' | 'organization'
      expected_attendees: number
      start_at: string
      end_at: string
      security_notified_at: string
      security_seen_at: string | null
      security_seen_by_name: string | null
      applicant_contact_snapshot: { full_name?: string; email?: string; student_or_staff_id?: string } | null
      organization_snapshot: { name?: string } | null
      room_name: string
      room_code: string
      building: string
      floor: string
    }>(
      `SELECT br.id, br.request_code, br.event_title, br.booking_mode,
              br.expected_attendees, br.start_at, br.end_at,
              br.security_notified_at, br.security_seen_at,
              sp.full_name AS security_seen_by_name,
              br.applicant_contact_snapshot, br.organization_snapshot,
              r.name AS room_name, r.room_code, r.building, r.floor
       FROM public.booking_requests br
       JOIN public.rooms r ON r.id = br.room_id
       LEFT JOIN public.profiles sp ON sp.id = br.security_seen_by
       WHERE br.security_notified_at IS NOT NULL
         AND br.status = 'approved'
       ORDER BY (br.security_seen_at IS NULL) DESC, br.start_at ASC`
    )

    const total = rows.length
    const unseen = rows.filter((r) => !r.security_seen_at).length
    const seen = total - unseen

    return NextResponse.json({
      notices: rows,
      counts: { total, unseen, seen },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
