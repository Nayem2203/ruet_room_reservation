import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const updateSettingSchema = z.object({
  key: z.enum([
    'allowed_email_domains',
    'require_institutional_verification',
    'pending_requests_hold_slot',
    'support_email',
  ]),
  value: z.unknown(),
})

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Super Admin privileges required.')
    }

    const { rows } = await query('SELECT * FROM public.app_settings ORDER BY key ASC')
    return NextResponse.json({ settings: rows })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Super Admin privileges required.')
    }

    const body = await request.json()
    const parsed = updateSettingSchema.parse(body)

    await query(
      `INSERT INTO public.app_settings (key, value, updated_by, updated_at)
       VALUES ($1, $2::jsonb, $3, NOW())
       ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()`,
      [parsed.key, JSON.stringify(parsed.value), user.id]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'settings.updated',
      entityType: 'app_settings',
      entityId: user.id,
      changesAfter: { key: parsed.key, value: parsed.value },
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err)
  }
}
