import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { hashPassword } from '@/backend/auth/password'
import { hashToken, revokeAllUserSessions } from '@/backend/auth/session'
import { checkRateLimit } from '@/shared/security/rate-limit'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const resetSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  password: z.string().min(8, 'New password must be at least 8 characters').max(128),
})

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'unknown'
    const rl = checkRateLimit(`reset:${ip}`, { limit: 10, windowMs: 10 * 60 * 1000 })
    if (!rl.success) {
      throw AppError.rateLimited()
    }

    const body = await request.json()
    const parsed = resetSchema.parse(body)
    const tokenHash = hashToken(parsed.token)

    const user = await queryOne<{ id: string; password_reset_expires_at: string | null }>(
      `SELECT id, password_reset_expires_at
       FROM public.auth_users
       WHERE password_reset_token_hash = $1
       LIMIT 1`,
      [tokenHash]
    )

    if (
      !user ||
      !user.password_reset_expires_at ||
      new Date(user.password_reset_expires_at).getTime() < Date.now()
    ) {
      throw AppError.badRequest('Password reset link is invalid or has expired.')
    }

    const newHash = await hashPassword(parsed.password)

    await query(
      `UPDATE public.auth_users
       SET password_hash = $1,
           password_reset_token_hash = NULL,
           password_reset_expires_at = NULL,
           updated_at = NOW()
       WHERE id = $2`,
      [newHash, user.id]
    )

    await revokeAllUserSessions(user.id)

    await recordAuditEvent({
      actorId: user.id,
      action: 'auth.password_reset',
      entityType: 'auth_user',
      entityId: user.id,
      ipAddress: ip,
    })

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully. You can now sign in.',
    })
  } catch (err) {
    return handleApiError(err)
  }
}
