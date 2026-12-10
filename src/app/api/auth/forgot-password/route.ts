import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { generateOpaqueToken, hashToken } from '@/backend/auth/session'
import { checkRateLimit } from '@/shared/security/rate-limit'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { enqueueNotification, processEmailQueue } from '@/backend/notifications/notification-service'

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
})

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'unknown'
    const rl = checkRateLimit(`forgot:${ip}`, { limit: 6, windowMs: 10 * 60 * 1000 })
    if (!rl.success) {
      throw AppError.rateLimited()
    }

    const body = await request.json()
    const parsed = schema.parse(body)
    const email = parsed.email.toLowerCase().trim()

    const user = await queryOne<{ id: string }>(
      'SELECT id FROM public.auth_users WHERE email = $1 LIMIT 1',
      [email]
    )

    let devResetUrl: string | undefined

    if (user) {
      const resetToken = generateOpaqueToken(24)
      const resetTokenHash = hashToken(resetToken)
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

      await query(
        `UPDATE public.auth_users
         SET password_reset_token_hash = $1,
             password_reset_expires_at = $2,
             updated_at = NOW()
         WHERE id = $3`,
        [resetTokenHash, expiresAt.toISOString(), user.id]
      )

      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
      const resetUrl = `${siteUrl}/reset-password?token=${encodeURIComponent(resetToken)}`

      await enqueueNotification({
        recipientUserId: user.id,
        eventType: 'auth.password_reset',
        title: 'RUET Room Reservation — Password Reset',
        body: `Use this link within 1 hour to set a new password:\n\n${resetUrl}`,
        idempotencyKey: `auth.password_reset:${user.id}:${resetTokenHash.slice(0, 12)}`,
        channels: ['email'],
      })

      const dispatch = await processEmailQueue(5)
      if (process.env.NODE_ENV !== 'production' && dispatch.mode === 'dev_log') {
        devResetUrl = resetUrl
      }
    }

    // Generic response to avoid account enumeration
    return NextResponse.json({
      success: true,
      message: 'If an account exists for this email, a password reset link has been sent.',
      ...(devResetUrl ? { devResetUrl } : {}),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
