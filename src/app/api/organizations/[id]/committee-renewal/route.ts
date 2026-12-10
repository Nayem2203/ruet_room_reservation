import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { withTransaction } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageOrganizationMembers } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const renewalSchema = z.object({
  committeeValidFrom: z.string().min(1, 'Start date is required'),
  committeeValidUntil: z.string().min(1, 'Expiry date is required'),
  newRepresentativeMembershipIds: z.array(pgUuid()).default([]),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id: orgId } = await params
    const allowed = await canManageOrganizationMembers(user.id, orgId)
    if (!allowed) {
      throw AppError.forbidden('You do not have authority to renew committee permissions.')
    }

    const body = await request.json()
    const parsed = renewalSchema.parse(body)
    const fromIso = new Date(parsed.committeeValidFrom).toISOString()
    const untilIso = new Date(parsed.committeeValidUntil).toISOString()

    if (new Date(untilIso) <= new Date(fromIso)) {
      throw AppError.badRequest('Committee expiry date must be after the start date.')
    }

    const result = await withTransaction(async (client) => {
      // 1. Revoke/expire prior booking representative permissions without deleting history
      const expired = await client.query(
        `UPDATE public.organization_memberships
         SET can_apply_for_bookings = FALSE,
             valid_until = NOW(),
             updated_at = NOW()
         WHERE organization_id = $1 AND can_apply_for_bookings = TRUE
         RETURNING id`,
        [orgId]
      )

      // 2. Update organization committee term dates (without re-verifying org existence)
      await client.query(
        `UPDATE public.organizations
         SET current_committee_valid_from = $2::timestamptz,
             current_committee_valid_until = $3::timestamptz,
             updated_at = NOW()
         WHERE id = $1`,
        [orgId, fromIso, untilIso]
      )

      // 3. Grant booking permissions to new representatives if specified
      let grantedCount = 0
      if (parsed.newRepresentativeMembershipIds.length > 0) {
        const granted = await client.query(
          `UPDATE public.organization_memberships
           SET can_apply_for_bookings = TRUE,
               valid_from = $2::timestamptz,
               valid_until = $3::timestamptz,
               decided_by = $4,
               decided_at = NOW(),
               updated_at = NOW()
           WHERE organization_id = $1
             AND id = ANY($5::uuid[])
             AND membership_status = 'active'
           RETURNING id`,
          [orgId, fromIso, untilIso, user.id, parsed.newRepresentativeMembershipIds]
        )
        grantedCount = granted.rowCount ?? 0
      }

      return {
        revokedCount: expired.rowCount ?? 0,
        grantedCount,
      }
    })

    await recordAuditEvent({
      actorId: user.id,
      action: 'organization.committee_renewed',
      entityType: 'organization',
      entityId: orgId,
      changesAfter: {
        committee_valid_from: fromIso,
        committee_valid_until: untilIso,
        ...result,
      },
    })

    return NextResponse.json({ success: true, ...result })
  } catch (err) {
    return handleApiError(err)
  }
}
