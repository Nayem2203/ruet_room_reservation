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
      `SELECT br.id, br.request_code, br.event_title, br.status, br.booking_mode,
              br.start_at, br.end_at, br.created_at, br.submitted_at, br.organization_snapshot,
              br.current_step_order, br.payment_status, br.security_notified_at, br.workflow_snapshot,
              jsonb_build_object('name', r.name, 'room_code', r.room_code) AS rooms
       FROM public.booking_requests br
       JOIN public.rooms r ON r.id = br.room_id
       WHERE br.applicant_user_id = $1
       ORDER BY br.created_at DESC`,
      [user.id]
    )

    return NextResponse.json({ requests: rows })
  } catch (err) {
    return handleApiError(err)
  }
}
