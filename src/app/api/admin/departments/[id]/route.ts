import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const patchSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  code: z.string().trim().min(2).max(20).optional(),
  officialWebsiteUrl: z.string().trim().url().nullable().optional().or(z.literal('')),
  needsAdminReview: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Only Super Admins can update departments.')
    }

    const { id } = await params
    const body = await request.json()
    const parsed = patchSchema.parse(body)

    const updated = await queryOne(
      `UPDATE public.departments
       SET name = COALESCE($2, name),
           code = COALESCE($3, code),
           official_website_url = CASE WHEN $4::boolean THEN $5 ELSE official_website_url END,
           needs_admin_review = COALESCE($6, needs_admin_review),
           is_active = COALESCE($7, is_active),
           source_checked_at = CASE WHEN $6 = FALSE THEN NOW() ELSE source_checked_at END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        id,
        parsed.name ?? null,
        parsed.code ? parsed.code.toUpperCase() : null,
        parsed.officialWebsiteUrl !== undefined,
        parsed.officialWebsiteUrl || null,
        parsed.needsAdminReview ?? null,
        parsed.isActive ?? null,
      ]
    )

    if (!updated) throw AppError.notFound('Department not found')

    await recordAuditEvent({
      actorId: user.id,
      action: 'department.updated',
      entityType: 'department',
      entityId: id,
      changesAfter: parsed,
    })

    return NextResponse.json({ department: updated })
  } catch (err) {
    return handleApiError(err)
  }
}
