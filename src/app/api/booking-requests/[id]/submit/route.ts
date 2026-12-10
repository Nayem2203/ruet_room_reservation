import { NextRequest, NextResponse } from 'next/server'
import { withUserContext } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { processEmailQueue } from '@/backend/notifications/notification-service'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params

    await withUserContext(user.id, async (client) => {
      await client.query('SELECT public.submit_booking_draft($1::uuid)', [id])
    })

    await processEmailQueue(5).catch(() => {})
    return NextResponse.json({ success: true, status: 'submitted' })
  } catch (err) {
    return handleApiError(err)
  }
}
