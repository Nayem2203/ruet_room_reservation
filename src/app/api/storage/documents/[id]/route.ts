import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canReviewOrganization } from '@/backend/permissions/authorization'
import { readPrivateFile, verifyStorageToken } from '@/backend/storage/local-storage'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')

    const doc = await queryOne<{
      id: string
      organization_id: string
      uploaded_by: string
      storage_path: string
      original_filename: string
      mime_type: string
      verification_authority_unit_id: string | null
      department_id: string | null
    }>(
      `SELECT d.id, d.organization_id, d.uploaded_by, d.storage_path, d.original_filename, d.mime_type,
              o.verification_authority_unit_id, o.department_id
       FROM public.organization_verification_documents d
       JOIN public.organizations o ON o.id = d.organization_id
       WHERE d.id = $1
       LIMIT 1`,
      [id]
    )

    if (!doc) {
      throw AppError.notFound('Document not found')
    }

    const user = await getAuthenticatedUser(false)
    let authorized = false

    if (user) {
      if (user.id === doc.uploaded_by) {
        authorized = true
      } else {
        authorized = await canReviewOrganization(
          user.id,
          doc.verification_authority_unit_id,
          doc.department_id
        )
      }
    }

    // Even with a signed token, require either an authenticated authorized session or a valid short-lived HMAC token
    if (!authorized && (!token || !verifyStorageToken(token, doc.id))) {
      throw AppError.forbidden('You are not authorized to access this private document.')
    }

    const buffer = await readPrivateFile(doc.storage_path)
    const safeName = doc.original_filename.replace(/[^a-zA-Z0-9._-]/g, '_')

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': doc.mime_type || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store, max-age=0',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
