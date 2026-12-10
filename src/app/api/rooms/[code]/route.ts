import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params
    const decodedCode = decodeURIComponent(code)
    const user = await getAuthenticatedUser(false)
    const allowedVisibilities = user ? ['public', 'authenticated'] : ['public']

    const room = await queryOne<{ id: string }>(
      `SELECT
         r.*,
         jsonb_build_object('id', fu.id, 'name', fu.name, 'unit_type', fu.unit_type) AS facility_units,
         CASE WHEN aw.id IS NULL THEN NULL ELSE jsonb_build_object('id', aw.id, 'name', aw.name, 'version', aw.version) END AS workflow,
         COALESCE(
           (
             SELECT jsonb_agg(
               jsonb_build_object(
                 'id', rf.id,
                 'quantity', rf.quantity,
                 'notes', rf.notes,
                 'condition_status', rf.condition_status,
                 'facility_catalog', jsonb_build_object('name', fc.name, 'unit_label', fc.unit_label, 'category', fc.category)
               )
               ORDER BY fc.name
             )
             FROM public.room_facilities rf
             JOIN public.facility_catalog fc ON fc.id = rf.facility_id
             WHERE rf.room_id = r.id
           ),
           '[]'::jsonb
         ) AS room_facilities
       FROM public.rooms r
       JOIN public.facility_units fu ON fu.id = r.owner_unit_id
       LEFT JOIN public.approval_workflows aw ON aw.id = r.approval_workflow_id
       WHERE r.room_code = $1 AND r.is_active = TRUE AND r.visibility = ANY($2::text[])
       LIMIT 1`,
      [decodedCode, allowedVisibilities]
    )

    if (!room) {
      throw AppError.notFound('Room not found')
    }

    const { searchParams } = new URL(request.url)
    const daysParam = Number(searchParams.get('days') || '7')
    const days = Number.isFinite(daysParam) && daysParam > 0 ? Math.min(daysParam, 31) : 7
    const fromParam = searchParams.get('from') || new Date().toISOString()
    const toParam =
      searchParams.get('to') || new Date(new Date(fromParam).getTime() + days * 86400000).toISOString()

    const [bookingsRes, blocksRes, rulesRes] = await Promise.all([
      query(
        `SELECT start_at, end_at
         FROM public.confirmed_bookings
         WHERE room_id = $1 AND status = 'confirmed' AND end_at > $2::timestamptz AND start_at < $3::timestamptz
         ORDER BY start_at ASC`,
        [room.id, fromParam, toParam]
      ),
      query(
        `SELECT start_at, end_at, reason, block_type
         FROM public.room_blocks
         WHERE room_id = $1 AND end_at > $2::timestamptz AND start_at < $3::timestamptz
         ORDER BY start_at ASC`,
        [room.id, fromParam, toParam]
      ),
      query(
        `SELECT day_of_week, start_time::text, end_time::text, is_available, effective_from, effective_until
         FROM public.room_availability_rules
         WHERE room_id = $1 AND is_available = TRUE
         ORDER BY day_of_week ASC, start_time ASC`,
        [room.id]
      ),
    ])

    return NextResponse.json({
      room,
      confirmedBookings: bookingsRes.rows,
      blocks: blocksRes.rows,
      availabilityRules: rulesRes.rows,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
