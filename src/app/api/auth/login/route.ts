import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne } from '@/backend/db/pool'
import { verifyPassword } from '@/backend/auth/password'
import { createSession, setSessionCookie } from '@/backend/auth/session'
import { getUserActiveRoles } from '@/backend/permissions/authorization'
import { checkRateLimit } from '@/shared/security/rate-limit'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'unknown'
    const rl = checkRateLimit(`login:${ip}`, { limit: 20, windowMs: 5 * 60 * 1000 })
    if (!rl.success) {
      throw AppError.rateLimited()
    }

    const body = await request.json()
    const parsed = loginSchema.parse(body)
    const email = parsed.email.toLowerCase().trim()

    const user = await queryOne<{
      id: string
      email: string
      password_hash: string
      email_verified_at: string | null
    }>(
      `SELECT id, email, password_hash, email_verified_at
       FROM public.auth_users
       WHERE email = $1
       LIMIT 1`,
      [email]
    )

    if (!user) {
      throw AppError.unauthenticated('Invalid email or password.')
    }

    const valid = await verifyPassword(parsed.password, user.password_hash)
    if (!valid) {
      throw AppError.unauthenticated('Invalid email or password.')
    }

    if (!user.email_verified_at) {
      return NextResponse.json(
        {
          error: {
            code: 'EMAIL_NOT_CONFIRMED',
            message: 'Your email is not verified yet. Please check your inbox for the confirmation link.',
          },
        },
        { status: 403 }
      )
    }

    const { token, expiresAt } = await createSession(user.id, {
      ipAddress: ip,
      userAgent: request.headers.get('user-agent'),
    })
    await setSessionCookie(token, expiresAt)

    const roles = await getUserActiveRoles(user.id)
    const roleKeys = roles.map((r) => r.role_key)

    let redirectTo = '/profile'
    if (roleKeys.includes('super_admin')) {
      redirectTo = '/admin'
    } else if (roleKeys.includes('department_admin') || roleKeys.includes('facility_admin')) {
      redirectTo = '/admin/rooms'
    } else if (roleKeys.includes('approver')) {
      redirectTo = '/approvals'
    }

    await recordAuditEvent({
      actorId: user.id,
      action: 'auth.login',
      entityType: 'auth_user',
      entityId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get('user-agent'),
    })

    return NextResponse.json({
      success: true,
      redirectTo,
      user: {
        id: user.id,
        email: user.email,
        roles: roleKeys,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
