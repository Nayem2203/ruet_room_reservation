import { NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function POST() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    await query(
      `UPDATE public.notifications
       SET read_at = NOW(), status = 'sent'
       WHERE recipient_user_id = $1 AND channel = 'in_app' AND read_at IS NULL`,
      [user.id]
    )

    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err)
  }
}
