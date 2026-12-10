import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getScopedUnitIds, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { enqueueNotification } from '@/backend/notifications/notification-service'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const decisionSchema = z.object({
  status: z.enum(['verified', 'rejected', 'suspended']),
  note: z.string().trim().max(500).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { userId } = await params
    const body = await request.json()
    const parsed = decisionSchema.parse(body)

    const target = await queryOne<{
      id: string
      department_id: string | null
      institutional_status: string
    }>(
      'SELECT id, department_id, institutional_status FROM public.profiles WHERE id = $1 LIMIT 1',
      [userId]
    )

    if (!target) {
      throw AppError.notFound('User profile not found')
    }

    const superAdmin = await isSuperAdmin(user.id)
    if (!superAdmin) {
      const unitIds = await getScopedUnitIds(user.id, ['department_admin'])
      if (unitIds.length === 0 || !target.department_id) {
        throw AppError.forbidden('You do not have authority to verify this profile.', 'AUTHORITY_SCOPE_DENIED')
      }
      const match = await queryOne<{ id: string }>(
        `SELECT id FROM public.facility_units WHERE id = ANY($1::uuid[]) AND department_id = $2 LIMIT 1`,
        [unitIds, target.department_id]
      )
      if (!match) {
        throw AppError.forbidden('You can only verify members within your assigned department.', 'AUTHORITY_SCOPE_DENIED')
      }
    }

    if (target.id === user.id && !superAdmin) {
      throw AppError.forbidden('You cannot verify your own institutional status.')
    }

    const updated = await queryOne(
      `UPDATE public.profiles
       SET institutional_status = $2,
           institutional_verified_at = CASE WHEN $2 = 'verified' THEN NOW() ELSE institutional_verified_at END,
           institutional_verified_by = $3,
           institutional_review_note = $4,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, full_name, email_normalized, institutional_status, institutional_review_note`,
      [userId, parsed.status, user.id, parsed.note || null]
    )

    await enqueueNotification({
      recipientUserId: userId,
      eventType: `profile.institutional_${parsed.status}`,
      title:
        parsed.status === 'verified'
          ? 'Institutional RUET status verified'
          : parsed.status === 'rejected'
          ? 'Institutional verification rejected'
          : 'Institutional account status suspended',
      body: parsed.note || `Your institutional status has been updated to ${parsed.status}.`,
    })

    await recordAuditEvent({
      actorId: user.id,
      action: `profile.institutional_${parsed.status}`,
      entityType: 'profile',
      entityId: userId,
      changesBefore: { institutional_status: target.institutional_status },
      changesAfter: { institutional_status: parsed.status, note: parsed.note || null },
    })

    return NextResponse.json({ profile: updated })
  } catch (err) {
    return handleApiError(err)
  }
}
