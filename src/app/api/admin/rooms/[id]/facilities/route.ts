import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageRoom } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const upsertFacilitySchema = z.object({
  facilityId: pgUuid(),
  quantity: z.coerce.number().int().min(0),
  conditionStatus: z.enum(['operational', 'degraded', 'non_functional']).default('operational'),
  notes: z.string().trim().max(300).nullable().optional(),
})

async function assertRoomAccess(userId: string, roomId: string) {
  const room = await queryOne<{ id: string; owner_unit_id: string }>(
    'SELECT id, owner_unit_id FROM public.rooms WHERE id = $1 LIMIT 1',
    [roomId]
  )
  if (!room) throw AppError.notFound('Room not found')
  if (!(await canManageRoom(userId, room.owner_unit_id))) {
    throw AppError.forbidden('You cannot manage facilities for this room.', 'AUTHORITY_SCOPE_DENIED')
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
      `SELECT rf.*, fc.name AS facility_name, fc.category, fc.unit_label
       FROM public.room_facilities rf
       JOIN public.facility_catalog fc ON fc.id = rf.facility_id
       WHERE rf.room_id = $1
       ORDER BY fc.name ASC`,
      [id]
    )
    return NextResponse.json({ facilities: rows })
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
    const parsed = upsertFacilitySchema.parse(body)

    const row = await queryOne(
      `INSERT INTO public.room_facilities (
         room_id, facility_id, quantity, condition_status, notes, last_verified_at, verified_by
       ) VALUES ($1, $2, $3, $4, $5, NOW(), $6)
       ON CONFLICT (room_id, facility_id) DO UPDATE
       SET quantity = EXCLUDED.quantity,
           condition_status = EXCLUDED.condition_status,
           notes = EXCLUDED.notes,
           last_verified_at = NOW(),
           verified_by = EXCLUDED.verified_by,
           updated_at = NOW()
       RETURNING *`,
      [id, parsed.facilityId, parsed.quantity, parsed.conditionStatus, parsed.notes || null, user.id]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'room_facility.upserted',
      entityType: 'room',
      entityId: id,
      changesAfter: parsed,
    })

    return NextResponse.json({ facility: row })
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
    const facilityId = searchParams.get('facilityId')
    if (!facilityId) throw AppError.badRequest('facilityId query parameter is required')

    await query('DELETE FROM public.room_facilities WHERE room_id = $1 AND facility_id = $2', [
      id,
      facilityId,
    ])
    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err)
  }
}
