import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canApproveRoom } from '@/backend/permissions/authorization'
import { generateAndStoreBookingPdf } from '@/backend/pdf/generate-and-store'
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
    const docId = searchParams.get('docId')
    const token = searchParams.get('token')

    const req = await queryOne<{
      id: string
      request_code: string
      applicant_user_id: string
      owner_unit_id: string
    }>(
      `SELECT br.id, br.request_code, br.applicant_user_id, r.owner_unit_id
       FROM public.booking_requests br
       JOIN public.rooms r ON r.id = br.room_id
       WHERE br.id = $1 LIMIT 1`,
      [id]
    )

    if (!req) throw AppError.notFound('Booking request not found')

    const user = await getAuthenticatedUser(false)
    let authorized = false
    if (user) {
      authorized =
        req.applicant_user_id === user.id || (await canApproveRoom(user.id, req.owner_unit_id))
    }

    if (!authorized && !(docId && token && verifyStorageToken(token, docId))) {
      throw AppError.forbidden('You are not authorized to download this application PDF.')
    }

    let pdfBuffer: Buffer
    let filename = `${req.request_code}.pdf`

    if (docId) {
      const doc = await queryOne<{ storage_path: string; document_type: string; version: number }>(
        `SELECT storage_path, document_type, version
         FROM public.application_documents
         WHERE id = $1 AND booking_request_id = $2
         LIMIT 1`,
        [docId, id]
      )
      if (!doc) throw AppError.notFound('Document version not found')
      pdfBuffer = await readPrivateFile(doc.storage_path)
      filename = `${req.request_code}-${doc.document_type}-v${doc.version}.pdf`
    } else {
      const actorId = user?.id || req.applicant_user_id
      const { buffer, document } = await generateAndStoreBookingPdf(id, actorId)
      pdfBuffer = buffer
      filename = `${req.request_code}-${document.document_type}-v${document.version}.pdf`
    }

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store, max-age=0',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
