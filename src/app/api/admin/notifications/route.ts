import { NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Super Admin privileges required')
    }

    const { rows } = await query(
      `SELECT n.id, n.channel, n.event_type, n.title, n.status, n.attempt_count,
              n.next_retry_at, n.sent_at, n.failure_reason, n.created_at,
              p.email_normalized AS recipient_email
       FROM public.notifications n
       JOIN public.profiles p ON p.id = n.recipient_user_id
       ORDER BY n.created_at DESC
       LIMIT 100`
    )

    return NextResponse.json({ notifications: rows })
  } catch (err) {
    return handleApiError(err)
  }
}
