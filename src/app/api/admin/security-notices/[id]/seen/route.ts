import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getScopedUnitIds, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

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

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    if (!(await hasSecurityOfficeAccess(user.id))) {
      throw AppError.forbidden('Only RUET Security Office administrators can mark requisitions as seen.')
    }

    const { id } = await params
    const existing = await queryOne<{
      id: string
      status: string
      security_notified_at: string | null
      security_seen_at: string | null
    }>(
      `SELECT id, status, security_notified_at, security_seen_at
       FROM public.booking_requests
       WHERE id = $1
       LIMIT 1`,
      [id]
    )

    if (!existing) {
      throw AppError.notFound('Booking request not found')
    }
    if (!existing.security_notified_at || existing.status !== 'approved') {
      throw AppError.badRequest('This booking request is not an approved Security Office requisition.')
    }

    const updated = await queryOne<{ security_seen_at: string }>(
      `UPDATE public.booking_requests
       SET security_seen_at = COALESCE(security_seen_at, NOW()),
           security_seen_by = COALESCE(security_seen_by, $2),
           updated_at = NOW()
       WHERE id = $1
       RETURNING security_seen_at`,
      [id, user.id]
    )

    await query(
      `UPDATE public.notifications
       SET read_at = COALESCE(read_at, NOW())
       WHERE recipient_user_id = $1
         AND event_type = 'booking.security_clearance'
         AND payload->>'request_id' = $2
         AND read_at IS NULL`,
      [user.id, id]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'booking.security_seen',
      entityType: 'booking_request',
      entityId: id,
      changesAfter: { security_seen_at: updated?.security_seen_at },
    })

    return NextResponse.json({
      success: true,
      security_seen_at: updated?.security_seen_at ?? null,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
