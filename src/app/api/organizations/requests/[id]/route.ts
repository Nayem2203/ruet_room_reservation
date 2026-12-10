import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canReviewOrganization } from '@/backend/permissions/authorization'
import { signStorageToken } from '@/backend/storage/local-storage'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const org = await queryOne<{
      id: string
      name: string
      slug: string
      organization_type: string
      department_id: string | null
      description: string | null
      official_contact_email: string | null
      website_url: string | null
      verification_status: string
      verification_authority_unit_id: string | null
      submitted_by: string
      rejection_reason: string | null
      verification_notes_internal: string | null
      created_at: string
      updated_at: string
    }>('SELECT * FROM public.organizations WHERE id = $1 LIMIT 1', [id])

    if (!org) {
      throw AppError.notFound('Organization registration request not found')
    }

    const isReviewer = await canReviewOrganization(
      user.id,
      org.verification_authority_unit_id,
      org.department_id
    )
    const isApplicant = org.submitted_by === user.id

    if (!isApplicant && !isReviewer) {
      throw AppError.forbidden('You do not have access to this organization registration request.')
    }

    // Strip internal reviewer notes if caller is only the applicant
    const safeOrg = {
      id: org.id,
      name: org.name,
      slug: org.slug,
      organization_type: org.organization_type,
      department_id: org.department_id,
      description: org.description,
      official_contact_email: org.official_contact_email,
      website_url: org.website_url,
      verification_status: org.verification_status,
      submitted_by: org.submitted_by,
      rejection_reason: org.rejection_reason,
      created_at: org.created_at,
      updated_at: org.updated_at,
      ...(isReviewer ? { verification_notes_internal: org.verification_notes_internal } : {}),
    }

    const [reviewsRes, docsRes] = await Promise.all([
      query(
        `SELECT id, action, public_note, ${isReviewer ? 'internal_note,' : ''} created_at
         FROM public.organization_registration_reviews
         WHERE organization_id = $1
         ORDER BY created_at DESC`,
        [org.id]
      ),
      query<{
        id: string
        document_type: string
        original_filename: string
        mime_type: string
        size_bytes: number
        review_status: string
        created_at: string
      }>(
        `SELECT id, document_type, original_filename, mime_type, size_bytes, review_status, created_at
         FROM public.organization_verification_documents
         WHERE organization_id = $1
         ORDER BY created_at DESC`,
        [org.id]
      ),
    ])

    const documents = docsRes.rows.map((d) => ({
      ...d,
      downloadUrl: `/api/storage/documents/${d.id}?token=${encodeURIComponent(signStorageToken(d.id, 120))}`,
    }))

    return NextResponse.json({
      organization: safeOrg,
      reviews: reviewsRes.rows,
      documents,
      isReviewer,
      isApplicant,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
