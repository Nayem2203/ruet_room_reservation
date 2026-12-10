import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne, withTransaction } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canReviewOrganization, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { enqueueNotification } from '@/backend/notifications/notification-service'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const DSW_FACILITY_UNIT_ID = 'c0000001-0000-0000-0000-000000000001'

const reviewSchema = z.object({
  action: z.enum([
    'under_review',
    'changes_requested',
    'verified',
    'rejected',
    'suspended',
    'reinstated',
  ]),
  publicNote: z.string().trim().max(1000).optional(),
  internalNote: z.string().trim().max(1000).optional(),
  activateProposedRepresentative: z.boolean().optional().default(false),
  grantRepresentativeBookingRights: z.boolean().optional().default(false),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id: orgId } = await params
    const org = await queryOne<{
      id: string
      name: string
      organization_type: string
      submitted_by: string
      department_id: string | null
      verification_status: string
      verification_authority_unit_id: string | null
      current_committee_valid_from: string | null
      current_committee_valid_until: string | null
    }>('SELECT * FROM public.organizations WHERE id = $1 LIMIT 1', [orgId])

    if (!org) throw AppError.notFound('Organization not found')

    const superAdmin = await isSuperAdmin(user.id)
    const allowed = await canReviewOrganization(
      user.id,
      org.verification_authority_unit_id,
      org.department_id
    )
    if (!allowed) {
      if (superAdmin) {
        throw AppError.forbidden(
          'Super Admins manage the platform and cannot approve club registrations. Assign a DSW Office Admin (central clubs) or Department Admin (departmental clubs).',
          'AUTHORITY_SCOPE_DENIED'
        )
      }
      throw AppError.forbidden(
        'You do not have authority to review this organization.',
        'AUTHORITY_SCOPE_DENIED'
      )
    }

    // Default deny self-approval
    if (org.submitted_by === user.id) {
      throw AppError.forbidden('You cannot review or verify an organization you submitted.')
    }

    const body = await request.json()
    const parsed = reviewSchema.parse(body)

    if (
      ['changes_requested', 'rejected', 'suspended'].includes(parsed.action) &&
      !parsed.publicNote
    ) {
      throw AppError.badRequest('A public reason/comment is required for this action.')
    }

    const isDeptForwardToCentral =
      parsed.action === 'verified' &&
      org.organization_type === 'department_club' &&
      org.verification_authority_unit_id !== DSW_FACILITY_UNIT_ID

    if (isDeptForwardToCentral) {
      const forwardNote =
        parsed.publicNote ||
        'Approved by Department Admin and forwarded to Central DSW Office for final approval.'

      await withTransaction(async (client) => {
        await client.query(
          `UPDATE public.organizations
           SET verification_status = 'under_review',
               verification_authority_unit_id = $2::uuid,
               verification_notes_internal = COALESCE($3, verification_notes_internal),
               updated_at = NOW()
           WHERE id = $1`,
          [org.id, DSW_FACILITY_UNIT_ID, parsed.internalNote || null]
        )

        await client.query(
          `INSERT INTO public.organization_registration_reviews (
             organization_id, reviewer_id, action, public_note, internal_note
           ) VALUES ($1, $2, 'under_review', $3, $4)`,
          [org.id, user.id, forwardNote, parsed.internalNote || null]
        )

        const { rows: dswAdmins } = await client.query<{ user_id: string }>(
          `SELECT DISTINCT user_id
           FROM public.role_assignments
           WHERE scope_type = 'facility_unit'
             AND scope_id = $1::uuid
             AND revoked_at IS NULL
             AND valid_from <= NOW()
             AND (valid_until IS NULL OR valid_until > NOW())`,
          [DSW_FACILITY_UNIT_ID]
        )

        for (const dswUser of dswAdmins) {
          await client.query(
            `INSERT INTO public.notifications (recipient_user_id, channel, event_type, title, body, payload)
             VALUES ($1, 'in_app', 'organization.forwarded_to_central', $2, $3, $4::jsonb)`,
            [
              dswUser.user_id,
              'Department-approved club ready for central review',
              org.name,
              JSON.stringify({ organization_id: org.id }),
            ]
          )
        }
      })

      await enqueueNotification({
        recipientUserId: org.submitted_by,
        eventType: 'organization.forwarded_to_central',
        title: `Department approved "${org.name}" — forwarded to Central DSW Office`,
        body: forwardNote,
        payload: { organization_id: org.id },
      })

      await recordAuditEvent({
        actorId: user.id,
        action: 'organization.department_approved_forwarded_central',
        entityType: 'organization',
        entityId: org.id,
        changesBefore: {
          verification_status: org.verification_status,
          verification_authority_unit_id: org.verification_authority_unit_id,
        },
        changesAfter: {
          verification_status: 'under_review',
          verification_authority_unit_id: DSW_FACILITY_UNIT_ID,
        },
      })

      return NextResponse.json({
        success: true,
        verification_status: 'under_review',
        forwardedToCentral: true,
      })
    }

    const targetStatus =
      parsed.action === 'reinstated' ? 'verified' : parsed.action

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE public.organizations
         SET verification_status = $2,
             verified_by = CASE WHEN $2 = 'verified' THEN $3 ELSE verified_by END,
             verified_at = CASE WHEN $2 = 'verified' THEN NOW() ELSE verified_at END,
             rejection_reason = CASE WHEN $2 = 'rejected' THEN $4 ELSE rejection_reason END,
             verification_notes_internal = COALESCE($5, verification_notes_internal),
             updated_at = NOW()
         WHERE id = $1`,
        [
          org.id,
          targetStatus,
          user.id,
          parsed.publicNote || null,
          parsed.internalNote || null,
        ]
      )

      await client.query(
        `INSERT INTO public.organization_registration_reviews (
           organization_id, reviewer_id, action, public_note, internal_note
         ) VALUES ($1, $2, $3, $4, $5)`,
        [
          org.id,
          user.id,
          parsed.action,
          parsed.publicNote || null,
          parsed.internalNote || null,
        ]
      )

      if (targetStatus === 'verified') {
        await client.query(
          `UPDATE public.organization_verification_documents
           SET review_status = 'accepted', reviewed_by = $2, reviewed_at = NOW()
           WHERE organization_id = $1 AND review_status = 'pending'`,
          [org.id, user.id]
        )

        // Separate step: reviewer may explicitly activate proposed representative &/or booking rights
        if (parsed.activateProposedRepresentative) {
          const defaultUntil = new Date()
          defaultUntil.setFullYear(defaultUntil.getFullYear() + 1)

          await client.query(
            `UPDATE public.organization_memberships
             SET membership_status = 'active',
                 organization_role = CASE WHEN organization_role = 'member' THEN 'organization_admin' ELSE organization_role END,
                 can_apply_for_bookings = $3,
                 valid_from = COALESCE(valid_from, NOW()),
                 valid_until = COALESCE(valid_until, $4::timestamptz),
                 decided_by = $2,
                 decided_at = NOW(),
                 updated_at = NOW()
             WHERE organization_id = $1 AND user_id = $5`,
            [
              org.id,
              user.id,
              parsed.grantRepresentativeBookingRights,
              org.current_committee_valid_until || defaultUntil.toISOString(),
              org.submitted_by,
            ]
          )

          await client.query(
            `INSERT INTO public.role_assignments (user_id, role_key, scope_type, scope_id, granted_by)
             SELECT $1, 'organization_admin', 'organization', $2, $3
             WHERE NOT EXISTS (
               SELECT 1 FROM public.role_assignments
               WHERE user_id = $1 AND role_key = 'organization_admin' AND scope_type = 'organization' AND scope_id = $2 AND revoked_at IS NULL
             )`,
            [org.submitted_by, org.id, user.id]
          )
        }
      }
    })

    await enqueueNotification({
      recipientUserId: org.submitted_by,
      eventType: `organization.${parsed.action}`,
      title: `Organization "${org.name}": ${parsed.action.replace('_', ' ')}`,
      body: parsed.publicNote || `Your organization registration status is now ${targetStatus}.`,
      payload: { organization_id: org.id },
    })

    await recordAuditEvent({
      actorId: user.id,
      action: `organization.${parsed.action}`,
      entityType: 'organization',
      entityId: org.id,
      changesBefore: { verification_status: org.verification_status },
      changesAfter: {
        verification_status: targetStatus,
        activateProposedRepresentative: parsed.activateProposedRepresentative,
        grantRepresentativeBookingRights: parsed.grantRepresentativeBookingRights,
      },
    })

    return NextResponse.json({ success: true, verification_status: targetStatus })
  } catch (err) {
    return handleApiError(err)
  }
}
