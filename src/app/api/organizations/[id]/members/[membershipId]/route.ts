import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageOrganizationMembers } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { enqueueNotification } from '@/backend/notifications/notification-service'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const actionSchema = z.object({
  action: z.enum(['approve', 'decline', 'revoke', 'update_role']),
  organizationRole: z
    .enum([
      'member',
      'president',
      'general_secretary',
      'advisor',
      'booking_representative',
      'organization_admin',
      'other',
    ])
    .optional(),
  note: z.string().trim().max(500).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; membershipId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id: orgId, membershipId } = await params
    const allowed = await canManageOrganizationMembers(user.id, orgId)
    if (!allowed) {
      throw AppError.forbidden('You do not have permission to manage members of this organization.')
    }

    const existing = await queryOne<{
      id: string
      user_id: string
      organization_id: string
      membership_status: string
      organization_role: string
    }>(
      `SELECT id, user_id, organization_id, membership_status, organization_role
       FROM public.organization_memberships
       WHERE id = $1 AND organization_id = $2
       LIMIT 1`,
      [membershipId, orgId]
    )

    if (!existing) throw AppError.notFound('Membership record not found')

    const body = await request.json()
    const parsed = actionSchema.parse(body)

    let updated
    if (parsed.action === 'approve') {
      updated = await queryOne(
        `UPDATE public.organization_memberships
         SET membership_status = 'active',
             decided_at = NOW(),
             decided_by = $2,
             organization_role = COALESCE($3, organization_role),
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [membershipId, user.id, parsed.organizationRole ?? null]
      )
    } else if (parsed.action === 'decline') {
      updated = await queryOne(
        `UPDATE public.organization_memberships
         SET membership_status = 'declined',
             can_apply_for_bookings = FALSE,
             decided_at = NOW(),
             decided_by = $2,
             notes = COALESCE($3, notes),
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [membershipId, user.id, parsed.note ?? null]
      )
    } else if (parsed.action === 'revoke') {
      updated = await queryOne(
        `UPDATE public.organization_memberships
         SET membership_status = 'revoked',
             can_apply_for_bookings = FALSE,
             decided_at = NOW(),
             decided_by = $2,
             notes = COALESCE($3, notes),
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [membershipId, user.id, parsed.note ?? null]
      )
    } else {
      if (!parsed.organizationRole) {
        throw AppError.badRequest('organizationRole is required for update_role')
      }
      updated = await queryOne(
        `UPDATE public.organization_memberships
         SET organization_role = $2,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [membershipId, parsed.organizationRole]
      )
    }

    // Keep organization_admin role_assignment synchronized if promoted/revoked
    if (parsed.action === 'revoke') {
      await query(
        `UPDATE public.role_assignments
         SET revoked_at = NOW()
         WHERE user_id = $1 AND role_key = 'organization_admin' AND scope_type = 'organization' AND scope_id = $2 AND revoked_at IS NULL`,
        [existing.user_id, orgId]
      )
    } else if (parsed.organizationRole === 'organization_admin' && (parsed.action === 'approve' || parsed.action === 'update_role')) {
      await query(
        `INSERT INTO public.role_assignments (user_id, role_key, scope_type, scope_id, granted_by)
         SELECT $1, 'organization_admin', 'organization', $2, $3
         WHERE NOT EXISTS (
           SELECT 1 FROM public.role_assignments
           WHERE user_id = $1 AND role_key = 'organization_admin' AND scope_type = 'organization' AND scope_id = $2 AND revoked_at IS NULL
         )`,
        [existing.user_id, orgId, user.id]
      )
    }

    await enqueueNotification({
      recipientUserId: existing.user_id,
      eventType: `organization.membership_${parsed.action}`,
      title: `Organization membership ${parsed.action}`,
      body: `Your membership status/role was updated (${parsed.action}).`,
    })

    await recordAuditEvent({
      actorId: user.id,
      action: `organization.membership_${parsed.action}`,
      entityType: 'organization_membership',
      entityId: membershipId,
      changesBefore: {
        membership_status: existing.membership_status,
        organization_role: existing.organization_role,
      },
      changesAfter: {
        action: parsed.action,
        organization_role: parsed.organizationRole ?? existing.organization_role,
      },
    })

    return NextResponse.json({ membership: updated })
  } catch (err) {
    return handleApiError(err)
  }
}
