import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageRoom } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const blockSchema = z.object({
  blockType: z.enum(['maintenance', 'exam', 'university_event', 'manual_block']),
  startAt: z.string().min(1),
  endAt: z.string().min(1),
  reason: z.string().trim().min(2).max(400),
})

async function assertRoomAccess(userId: string, roomId: string) {
  const room = await queryOne<{ id: string; owner_unit_id: string }>(
    'SELECT id, owner_unit_id FROM public.rooms WHERE id = $1 LIMIT 1',
    [roomId]
  )
  if (!room) throw AppError.notFound('Room not found')
  if (!(await canManageRoom(userId, room.owner_unit_id))) {
    throw AppError.forbidden('You cannot manage room blocks outside your assigned unit.', 'AUTHORITY_SCOPE_DENIED')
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
      `SELECT id, block_type, start_at, end_at, reason, created_by, created_at
       FROM public.room_blocks
       WHERE room_id = $1
       ORDER BY start_at DESC`,
      [id]
    )
    return NextResponse.json({ blocks: rows })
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
    const parsed = blockSchema.parse(body)
    if (new Date(parsed.endAt) <= new Date(parsed.startAt)) {
      throw AppError.badRequest('Block end time must be after start time.')
    }

    const row = await queryOne<{ id: string }>(
      `INSERT INTO public.room_blocks (room_id, block_type, start_at, end_at, reason, created_by)
       VALUES ($1, $2, $3::timestamptz, $4::timestamptz, $5, $6)
       RETURNING *`,
      [id, parsed.blockType, parsed.startAt, parsed.endAt, parsed.reason, user.id]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'room_block.created',
      entityType: 'room_block',
      entityId: row!.id,
      changesAfter: { room_id: id, ...parsed },
    })

    return NextResponse.json({ block: row }, { status: 201 })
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
    const blockId = searchParams.get('blockId')
    if (!blockId) throw AppError.badRequest('blockId query parameter is required')

    await query('DELETE FROM public.room_blocks WHERE id = $1 AND room_id = $2', [blockId, id])

    await recordAuditEvent({
      actorId: user.id,
      action: 'room_block.deleted',
      entityType: 'room_block',
      entityId: blockId,
      changesAfter: { room_id: id },
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err)
  }
}
