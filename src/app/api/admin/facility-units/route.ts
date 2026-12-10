import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const createUnitSchema = z.object({
  name: z.string().trim().min(2).max(150),
  unitType: z.enum(['department', 'central', 'office', 'other']),
  departmentId: pgUuid().nullable().optional(),
})

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { rows } = await query(
      `SELECT fu.*, d.name AS department_name, d.code AS department_code
       FROM public.facility_units fu
       LEFT JOIN public.departments d ON d.id = fu.department_id
       WHERE fu.is_active = TRUE
       ORDER BY fu.unit_type ASC, fu.name ASC`
    )
    return NextResponse.json({ facilityUnits: rows })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Only Super Admins can create facility units.')
    }

    const body = await request.json()
    const parsed = createUnitSchema.parse(body)

    const unit = await queryOne<{ id: string }>(
      `INSERT INTO public.facility_units (name, unit_type, department_id, is_active)
       VALUES ($1, $2, $3, TRUE)
       RETURNING *`,
      [parsed.name, parsed.unitType, parsed.departmentId || null]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'facility_unit.created',
      entityType: 'facility_unit',
      entityId: unit!.id,
      changesAfter: parsed,
    })

    return NextResponse.json({ facilityUnit: unit }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}
