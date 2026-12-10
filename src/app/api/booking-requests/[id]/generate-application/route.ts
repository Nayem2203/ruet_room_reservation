import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canApproveRoom } from '@/backend/permissions/authorization'
import { generateAndStoreBookingPdf } from '@/backend/pdf/generate-and-store'
import { signStorageToken } from '@/backend/storage/local-storage'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const req = await queryOne<{ applicant_user_id: string; owner_unit_id: string }>(
      `SELECT br.applicant_user_id, r.owner_unit_id
       FROM public.booking_requests br
       JOIN public.rooms r ON r.id = br.room_id
       WHERE br.id = $1 LIMIT 1`,
      [id]
    )

    if (!req) throw AppError.notFound('Booking request not found')
    const isAuthorized =
      req.applicant_user_id === user.id || (await canApproveRoom(user.id, req.owner_unit_id))
    if (!isAuthorized) {
      throw AppError.forbidden('You are not authorized to generate a PDF for this request.')
    }

    const { document } = await generateAndStoreBookingPdf(id, user.id)
    const downloadUrl = `/api/booking-requests/${id}/pdf?docId=${document.id}&token=${encodeURIComponent(
      signStorageToken(document.id, 300)
    )}`

    return NextResponse.json({ document, downloadUrl }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}
