import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { checkRateLimit } from '@/shared/security/rate-limit'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (user.userCategory !== 'student') {
      throw AppError.forbidden(
        'Only RUET students can join student clubs and organizations.'
      )
    }

    const rl = checkRateLimit(`join-org:${user.id}`, { limit: 15, windowMs: 10 * 60 * 1000 })
    if (!rl.success) throw AppError.rateLimited()

    const { id } = await params
    const org = await queryOne<{ id: string; name: string; verification_status: string }>(
      'SELECT id, name, verification_status FROM public.organizations WHERE id = $1 LIMIT 1',
      [id]
    )

    if (!org) throw AppError.notFound('Organization not found')
    if (org.verification_status !== 'verified') {
      throw AppError.forbidden(
        'Membership requests are only permitted for verified organizations.',
        'ORGANIZATION_NOT_VERIFIED'
      )
    }

    const existing = await queryOne<{ id: string; membership_status: string }>(
      `SELECT id, membership_status
       FROM public.organization_memberships
       WHERE organization_id = $1 AND user_id = $2 AND membership_status IN ('active', 'requested')
       LIMIT 1`,
      [org.id, user.id]
    )

    if (existing) {
      throw AppError.conflict(
        existing.membership_status === 'active'
          ? 'You are already an active member of this organization.'
          : 'You already have a pending membership request for this organization.'
      )
    }

    const membership = await queryOne<{ id: string }>(
      `INSERT INTO public.organization_memberships (
         organization_id, user_id, organization_role, membership_status, can_apply_for_bookings
       ) VALUES ($1, $2, 'member', 'requested', FALSE)
       RETURNING id, membership_status, organization_role, can_apply_for_bookings`,
      [org.id, user.id]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'organization.membership_requested',
      entityType: 'organization_membership',
      entityId: membership!.id,
      changesAfter: { organization_id: org.id },
    })

    return NextResponse.json({ membership }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}
