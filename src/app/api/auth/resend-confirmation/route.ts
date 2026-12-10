import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { generateOpaqueToken, hashToken } from '@/backend/auth/session'
import { checkRateLimit } from '@/shared/security/rate-limit'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { enqueueNotification, processEmailQueue } from '@/backend/notifications/notification-service'

const resendSchema = z.object({
  email: z.string().trim().email('Valid email required'),
})

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'unknown'
    const rl = checkRateLimit(`resend:${ip}`, { limit: 5, windowMs: 10 * 60 * 1000 })
    if (!rl.success) {
      throw AppError.rateLimited()
    }

    const body = await request.json()
    const parsed = resendSchema.parse(body)
    const email = parsed.email.toLowerCase().trim()

    const user = await queryOne<{ id: string; email_verified_at: string | null }>(
      'SELECT id, email_verified_at FROM public.auth_users WHERE email = $1 LIMIT 1',
      [email]
    )

    if (!user || user.email_verified_at) {
      return NextResponse.json({
        success: true,
        message: 'If this email is awaiting confirmation, a new verification link has been sent.',
      })
    }

    const verifyToken = generateOpaqueToken(24)
    const verifyTokenHash = hashToken(verifyToken)
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)

    await query(
      `UPDATE public.auth_users
       SET email_verification_token_hash = $1,
           email_verification_expires_at = $2,
           updated_at = NOW()
       WHERE id = $3`,
      [verifyTokenHash, expiresAt.toISOString(), user.id]
    )

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
    const confirmUrl = `${siteUrl}/api/auth/confirm?token=${encodeURIComponent(verifyToken)}`

    await enqueueNotification({
      recipientUserId: user.id,
      eventType: 'auth.verify_email',
      title: 'Verify your RUET Room Reservation email',
      body: `Click the following link to verify your email address:\n\n${confirmUrl}`,
      idempotencyKey: `auth.verify_email:${user.id}:${verifyTokenHash.slice(0, 12)}`,
      channels: ['email'],
    })

    const dispatch = await processEmailQueue(5)
    const isDevLocal = process.env.NODE_ENV !== 'production' && dispatch.mode === 'dev_log'

    return NextResponse.json({
      success: true,
      message: 'Verification email has been resent.',
      ...(isDevLocal ? { devVerificationUrl: confirmUrl } : {}),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
