import { NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { rows } = await query(
      `SELECT id, channel, event_type, title, body, payload, status, read_at, created_at
       FROM public.notifications
       WHERE recipient_user_id = $1 AND channel = 'in_app'
       ORDER BY created_at DESC
       LIMIT 100`,
      [user.id]
    )

    return NextResponse.json({ notifications: rows })
  } catch (err) {
    return handleApiError(err)
  }
}
