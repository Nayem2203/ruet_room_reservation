import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageRoom, getScopedUnitIds, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const importSchema = z.object({
  csv: z.string().trim().min(1, 'CSV content is required'),
  ownerUnitId: pgUuid().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const body = await request.json()
    const parsed = importSchema.parse(body)

    let targetUnitId = parsed.ownerUnitId
    if (!targetUnitId) {
      const scoped = await getScopedUnitIds(user.id, ['department_admin', 'facility_admin'])
      if (scoped.length > 0) {
        targetUnitId = scoped[0]
      } else if (await isSuperAdmin(user.id)) {
        const res = await query<{ id: string }>('SELECT id FROM public.facility_units WHERE is_active = TRUE LIMIT 1')
        targetUnitId = res.rows[0]?.id
      }
    }

    if (!targetUnitId) {
      throw AppError.badRequest('No facility unit available for imported rooms.')
    }
    if (!(await canManageRoom(user.id, targetUnitId))) {
      throw AppError.forbidden('You cannot import rooms for another unit.', 'AUTHORITY_SCOPE_DENIED')
    }

    const lines = parsed.csv.trim().split(/\r?\n/)
    if (lines.length < 2) {
      throw AppError.badRequest('CSV must contain a header row and at least one data row.')
    }

    let imported = 0
    let failed = 0

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',').map((p) => p.replace(/^"|"$/g, '').trim())
      if (parts.length < 6) {
        failed++
        continue
      }
      const [code, name, type, building, floor, capacity] = parts
      try {
        await query(
          `INSERT INTO public.rooms (
             room_code, name, room_type, building, floor, capacity, owner_unit_id, booking_enabled
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)`,
          [
            code.toUpperCase(),
            name,
            type || 'classroom',
            building || 'Campus',
            floor || '1st',
            Math.max(1, Number(capacity) || 30),
            targetUnitId,
          ]
        )
        imported++
      } catch {
        failed++
      }
    }

    await recordAuditEvent({
      actorId: user.id,
      action: 'room.bulk_imported',
      entityType: 'facility_unit',
      entityId: targetUnitId,
      changesAfter: { imported, failed },
    })

    return NextResponse.json({ imported, failed })
  } catch (err) {
    return handleApiError(err)
  }
}
