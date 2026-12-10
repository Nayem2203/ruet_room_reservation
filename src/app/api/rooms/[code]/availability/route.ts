import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/backend/db/pool'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params
    const decodedCode = decodeURIComponent(code)
    const { searchParams } = new URL(request.url)

    const from = searchParams.get('from') || new Date().toISOString()
    const to = searchParams.get('to') || new Date(Date.now() + 7 * 86400000).toISOString()

    const room = await queryOne<{
      id: string
      buffer_before_minutes: number
      buffer_after_minutes: number
      min_duration_minutes: number
      max_duration_minutes: number
      advance_booking_days: number
    }>(
      `SELECT id, buffer_before_minutes, buffer_after_minutes, min_duration_minutes, max_duration_minutes, advance_booking_days
       FROM public.rooms
       WHERE room_code = $1 AND is_active = TRUE
       LIMIT 1`,
      [decodedCode]
    )

    if (!room) {
      throw AppError.notFound('Room not found')
    }

    const [bookingsRes, blocksRes, rulesRes] = await Promise.all([
      query(
        `SELECT start_at, end_at
         FROM public.confirmed_bookings
         WHERE room_id = $1 AND status = 'confirmed' AND start_at < $3::timestamptz AND end_at > $2::timestamptz
         ORDER BY start_at ASC`,
        [room.id, from, to]
      ),
      query(
        `SELECT start_at, end_at, reason, block_type
         FROM public.room_blocks
         WHERE room_id = $1 AND start_at < $3::timestamptz AND end_at > $2::timestamptz
         ORDER BY start_at ASC`,
        [room.id, from, to]
      ),
      query(
        `SELECT day_of_week, start_time::text, end_time::text, is_available
         FROM public.room_availability_rules
         WHERE room_id = $1 AND is_available = TRUE
         ORDER BY day_of_week ASC`,
        [room.id]
      ),
    ])

    return NextResponse.json({
      roomId: room.id,
      buffers: {
        beforeMinutes: room.buffer_before_minutes,
        afterMinutes: room.buffer_after_minutes,
      },
      confirmedBookings: bookingsRes.rows,
      blocks: blocksRes.rows,
      availabilityRules: rulesRes.rows,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
