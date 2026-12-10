import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageRoom } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const patchSchema = z.object({
  isActive: z.boolean(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const existing = await queryOne<{ id: string; owner_unit_id: string; is_active: boolean }>(
      'SELECT id, owner_unit_id, is_active FROM public.application_templates WHERE id = $1 LIMIT 1',
      [id]
    )
    if (!existing) throw AppError.notFound('Template not found')

    if (!(await canManageRoom(user.id, existing.owner_unit_id))) {
      throw AppError.forbidden('You cannot modify templates outside your assigned unit.', 'AUTHORITY_SCOPE_DENIED')
    }

    const body = await request.json()
    const parsed = patchSchema.parse(body)

    const updated = await queryOne(
      `UPDATE public.application_templates
       SET is_active = $2,
           approved_by = CASE WHEN $2 = TRUE THEN $3 ELSE approved_by END
       WHERE id = $1
       RETURNING *`,
      [id, parsed.isActive, user.id]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: parsed.isActive ? 'template.activated' : 'template.deactivated',
      entityType: 'application_template',
      entityId: id,
      changesBefore: { is_active: existing.is_active },
      changesAfter: { is_active: parsed.isActive },
    })

    return NextResponse.json({ template: updated })
  } catch (err) {
    return handleApiError(err)
  }
}
