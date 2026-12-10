import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageRoom } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

const ruleSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Invalid time'),
  endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Invalid time'),
  isAvailable: z.boolean().optional().default(true),
  effectiveFrom: z.string().nullable().optional(),
  effectiveUntil: z.string().nullable().optional(),
})

async function assertRoomAccess(userId: string, roomId: string) {
  const room = await queryOne<{ id: string; owner_unit_id: string }>(
    'SELECT id, owner_unit_id FROM public.rooms WHERE id = $1 LIMIT 1',
    [roomId]
  )
  if (!room) throw AppError.notFound('Room not found')
  if (!(await canManageRoom(userId, room.owner_unit_id))) {
    throw AppError.forbidden('You cannot manage schedules for this room.', 'AUTHORITY_SCOPE_DENIED')
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    const { id } = await params
    await assertRoomAccess(user.id, id)

    const { rows } = await query(
      `SELECT id, day_of_week, start_time::text, end_time::text, is_available, effective_from, effective_until
       FROM public.room_availability_rules
       WHERE room_id = $1
       ORDER BY day_of_week ASC, start_time ASC`,
      [id]
    )
    return NextResponse.json({ rules: rows })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    const { id } = await params
    await assertRoomAccess(user.id, id)

    const body = await request.json()
    const parsed = ruleSchema.parse(body)
    if (parsed.endTime <= parsed.startTime) {
      throw AppError.badRequest('End time must be after start time.')
    }

    const row = await queryOne(
      `INSERT INTO public.room_availability_rules (
         room_id, day_of_week, start_time, end_time, is_available, effective_from, effective_until
       ) VALUES ($1, $2, $3::time, $4::time, $5, $6, $7)
       RETURNING id, day_of_week, start_time::text, end_time::text, is_available, effective_from, effective_until`,
      [
        id,
        parsed.dayOfWeek,
        parsed.startTime,
        parsed.endTime,
        parsed.isAvailable,
        parsed.effectiveFrom || null,
        parsed.effectiveUntil || null,
      ]
    )
    return NextResponse.json({ rule: row }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    const { id } = await params
    await assertRoomAccess(user.id, id)

    const { searchParams } = new URL(request.url)
    const ruleId = searchParams.get('ruleId')
    if (!ruleId) throw AppError.badRequest('ruleId query parameter is required')

    await query('DELETE FROM public.room_availability_rules WHERE id = $1 AND room_id = $2', [
      ruleId,
      id,
    ])
    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err)
  }
}
