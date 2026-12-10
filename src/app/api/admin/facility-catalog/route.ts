import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getScopedUnitIds, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.enum(['audio_visual', 'furniture', 'utility', 'computing', 'other']),
  unitLabel: z.string().trim().min(1).max(30).default('units'),
})

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { rows } = await query(
      'SELECT * FROM public.facility_catalog ORDER BY category ASC, name ASC'
    )
    return NextResponse.json({ catalog: rows })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const scoped = await getScopedUnitIds(user.id, ['department_admin', 'facility_admin'])
    if (!superAdmin && scoped.length === 0) {
      throw AppError.forbidden('Administrator access required.')
    }

    const body = await request.json()
    const parsed = createSchema.parse(body)

    const item = await queryOne<{ id: string }>(
      `INSERT INTO public.facility_catalog (name, category, unit_label, is_active)
       VALUES ($1, $2, $3, TRUE)
       RETURNING *`,
      [parsed.name, parsed.category, parsed.unitLabel]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'facility_catalog.created',
      entityType: 'facility_catalog',
      entityId: item!.id,
      changesAfter: parsed,
    })

    return NextResponse.json({ item }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Only Super Admins can modify catalog items.')
    }

    const body = await request.json()
    const schema = z.object({
      id: pgUuid(),
      isActive: z.boolean().optional(),
      name: z.string().trim().min(2).max(100).optional(),
    })
    const parsed = schema.parse(body)

    const updated = await queryOne(
      `UPDATE public.facility_catalog
       SET is_active = COALESCE($2, is_active),
           name = COALESCE($3, name)
       WHERE id = $1
       RETURNING *`,
      [parsed.id, parsed.isActive ?? null, parsed.name ?? null]
    )

    return NextResponse.json({ item: updated })
  } catch (err) {
    return handleApiError(err)
  }
}
