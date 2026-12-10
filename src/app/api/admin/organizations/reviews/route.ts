import { NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canReviewOrganization, getScopedUnitIds, getUserActiveRoles, isSuperAdmin } from '@/backend/permissions/authorization'
import { signStorageToken } from '@/backend/storage/local-storage'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const roles = await getUserActiveRoles(user.id)
    const hasReviewerRole =
      superAdmin ||
      roles.some((r) => ['facility_admin', 'department_admin', 'approver'].includes(r.role_key))

    if (!hasReviewerRole) {
      throw AppError.forbidden('Reviewer privileges required.')
    }

    const unitIds = await getScopedUnitIds(user.id)

    let sql = `
      SELECT o.*,
             jsonb_build_object('id', p.id, 'full_name', p.full_name, 'email_normalized', p.email_normalized, 'student_or_staff_id', p.student_or_staff_id) AS profiles,
             CASE WHEN d.id IS NULL THEN NULL ELSE jsonb_build_object('name', d.name, 'code', d.code) END AS departments,
             (
               SELECT jsonb_agg(
                 jsonb_build_object(
                   'id', doc.id,
                   'document_type', doc.document_type,
                   'original_filename', doc.original_filename,
                   'mime_type', doc.mime_type,
                   'size_bytes', doc.size_bytes,
                   'review_status', doc.review_status,
                   'created_at', doc.created_at
                 )
                 ORDER BY doc.created_at DESC
               )
               FROM public.organization_verification_documents doc
               WHERE doc.organization_id = o.id
             ) AS documents,
             (
               SELECT jsonb_build_object(
                 'id', m.id,
                 'organization_role', m.organization_role,
                 'membership_status', m.membership_status,
                 'can_apply_for_bookings', m.can_apply_for_bookings
               )
               FROM public.organization_memberships m
               WHERE m.organization_id = o.id AND m.user_id = o.submitted_by
               ORDER BY m.created_at DESC
               LIMIT 1
             ) AS proposed_membership
      FROM public.organizations o
      JOIN public.profiles p ON p.id = o.submitted_by
      LEFT JOIN public.departments d ON d.id = o.department_id
      WHERE o.verification_status IN ('submitted', 'under_review', 'changes_requested', 'verified', 'suspended')
    `
    const params: unknown[] = []
    if (!superAdmin) {
      sql += ` AND o.verification_authority_unit_id = ANY($1::uuid[])`
      params.push(unitIds)
    }

    sql += ` ORDER BY (o.verification_status IN ('submitted', 'under_review')) DESC, o.created_at DESC`

    const { rows } = await query<{
      verification_authority_unit_id: string | null
      department_id: string | null
      documents: { id: string; [key: string]: unknown }[] | null
      [key: string]: unknown
    }>(sql, params)

    const enriched = await Promise.all(
      rows.map(async (row) => {
        const canDecide = await canReviewOrganization(
          user.id,
          row.verification_authority_unit_id,
          row.department_id
        )
        return {
          ...row,
          canDecide,
          documents: (row.documents ?? []).map((doc) => ({
            ...doc,
            downloadUrl: `/api/storage/documents/${doc.id}?token=${encodeURIComponent(signStorageToken(doc.id, 300))}`,
          })),
        }
      })
    )

    return NextResponse.json({ organizations: enriched })
  } catch (err) {
    return handleApiError(err)
  }
}
