import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageOrganizationMembers } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { enqueueNotification } from '@/backend/notifications/notification-service'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const schema = z.object({
  canApplyForBookings: z.boolean(),
  validFrom: z.string().optional().nullable(),
  validUntil: z.string().optional().nullable(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; membershipId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id: orgId, membershipId } = await params
    const allowed = await canManageOrganizationMembers(user.id, orgId)
    if (!allowed) {
      throw AppError.forbidden('You do not have authority to modify booking permissions for this organization.')
    }

    const existing = await queryOne<{
      id: string
      user_id: string
      membership_status: string
      can_apply_for_bookings: boolean
    }>(
      `SELECT id, user_id, membership_status, can_apply_for_bookings
       FROM public.organization_memberships
       WHERE id = $1 AND organization_id = $2
       LIMIT 1`,
      [membershipId, orgId]
    )

    if (!existing) throw AppError.notFound('Membership record not found')
    if (existing.membership_status !== 'active') {
      throw AppError.badRequest('Booking permission can only be granted to active members.')
    }

    const body = await request.json()
    const parsed = schema.parse(body)

    const defaultValidUntil = new Date()
    defaultValidUntil.setFullYear(defaultValidUntil.getFullYear() + 1)

    const validFrom = parsed.canApplyForBookings
      ? parsed.validFrom
        ? new Date(parsed.validFrom).toISOString()
        : new Date().toISOString()
      : null
    const validUntil = parsed.canApplyForBookings
      ? parsed.validUntil
        ? new Date(parsed.validUntil).toISOString()
        : defaultValidUntil.toISOString()
      : null

    if (validFrom && validUntil && new Date(validUntil) <= new Date(validFrom)) {
      throw AppError.badRequest('Expiry date must be after start date.')
    }

    const updated = await queryOne(
      `UPDATE public.organization_memberships
       SET can_apply_for_bookings = $2,
           valid_from = COALESCE($3::timestamptz, valid_from),
           valid_until = $4::timestamptz,
           decided_by = $5,
           decided_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [membershipId, parsed.canApplyForBookings, validFrom, validUntil, user.id]
    )

    await enqueueNotification({
      recipientUserId: existing.user_id,
      eventType: parsed.canApplyForBookings
        ? 'organization.booking_permission_granted'
        : 'organization.booking_permission_revoked',
      title: parsed.canApplyForBookings
        ? 'Booking representative permission granted'
        : 'Booking representative permission revoked',
      body: parsed.canApplyForBookings
        ? 'You are now authorized to submit room booking requests on behalf of the organization.'
        : 'Your booking representative permission has been revoked. Prior booking history remains preserved.',
    })

    await recordAuditEvent({
      actorId: user.id,
      action: parsed.canApplyForBookings
        ? 'organization.booking_permission_granted'
        : 'organization.booking_permission_revoked',
      entityType: 'organization_membership',
      entityId: membershipId,
      changesBefore: { can_apply_for_bookings: existing.can_apply_for_bookings },
      changesAfter: {
        can_apply_for_bookings: parsed.canApplyForBookings,
        valid_from: validFrom,
        valid_until: validUntil,
      },
    })

    return NextResponse.json({ membership: updated })
  } catch (err) {
    return handleApiError(err)
  }
}
