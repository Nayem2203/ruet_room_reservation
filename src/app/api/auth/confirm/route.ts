import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/backend/db/pool'
import { createSession, hashToken, setSessionCookie } from '@/backend/auth/session'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const token = searchParams.get('token')
  const next = searchParams.get('next') || '/profile'

  if (!token) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent('Invalid verification link.')}`)
  }

  const tokenHash = hashToken(token)
  const user = await queryOne<{
    id: string
    email: string
    email_verification_expires_at: string | null
  }>(
    `SELECT id, email, email_verification_expires_at
     FROM public.auth_users
     WHERE email_verification_token_hash = $1
     LIMIT 1`,
    [tokenHash]
  )

  if (!user) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent('Verification link is invalid or already used.')}`
    )
  }

  if (
    user.email_verification_expires_at &&
    new Date(user.email_verification_expires_at).getTime() < Date.now()
  ) {
    return NextResponse.redirect(
      `${origin}/confirm-pending?email=${encodeURIComponent(user.email)}&error=${encodeURIComponent('Verification link expired. Please resend.')}`
    )
  }

  await query(
    `UPDATE public.auth_users
     SET email_verified_at = COALESCE(email_verified_at, NOW()),
         email_verification_token_hash = NULL,
         email_verification_expires_at = NULL,
         updated_at = NOW()
     WHERE id = $1`,
    [user.id]
  )

  const { token: sessionToken, expiresAt } = await createSession(user.id, {
    ipAddress: request.headers.get('x-forwarded-for'),
    userAgent: request.headers.get('user-agent'),
  })
  await setSessionCookie(sessionToken, expiresAt)

  await recordAuditEvent({
    actorId: user.id,
    action: 'auth.email_confirmed',
    entityType: 'auth_user',
    entityId: user.id,
  })

  const safeNext = next.startsWith('/') ? next : '/profile'
  return NextResponse.redirect(`${origin}${safeNext}`)
}
