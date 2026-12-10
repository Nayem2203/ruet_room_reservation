import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne, withTransaction } from '@/backend/db/pool'
import { hashPassword } from '@/backend/auth/password'
import { generateOpaqueToken, hashToken } from '@/backend/auth/session'
import { checkRateLimit } from '@/shared/security/rate-limit'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { enqueueNotification, processEmailQueue } from '@/backend/notifications/notification-service'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const signupSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().trim().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    userCategory: z.enum(['student', 'faculty', 'staff', 'other']).default('student'),
    departmentId: pgUuid('Invalid department').nullable().optional(),
    studentOrStaffId: z.string().trim().max(50).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.userCategory === 'student' && !data.studentOrStaffId?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['studentOrStaffId'],
        message: 'Student roll number is required for student accounts.',
      })
    }
    if ((data.userCategory === 'student' || data.userCategory === 'faculty') && !data.departmentId) {
      ctx.addIssue({
        code: 'custom',
        path: ['departmentId'],
        message: 'Please select your academic department.',
      })
    }
  })

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'unknown'
    const rl = checkRateLimit(`signup:${ip}`, { limit: 10, windowMs: 10 * 60 * 1000 })
    if (!rl.success) {
      throw AppError.rateLimited()
    }

    const body = await request.json()
    const parsed = signupSchema.parse(body)
    const email = parsed.email.toLowerCase().trim()

    // Check configurable allowed_email_domains setting
    const domainSetting = await queryOne<{ value: unknown }>(
      `SELECT value FROM public.app_settings WHERE key = 'allowed_email_domains' LIMIT 1`
    )
    const allowedDomains = Array.isArray(domainSetting?.value)
      ? (domainSetting.value as string[]).map((d) => d.toLowerCase().trim()).filter(Boolean)
      : []

    if (allowedDomains.length > 0) {
      const domain = email.split('@')[1] || ''
      if (!allowedDomains.some((d) => domain === d || domain.endsWith(`.${d}`))) {
        throw AppError.validation({
          email: [`Email domain must match an approved RUET domain (${allowedDomains.join(', ')})`],
        })
      }
    }

    const existing = await queryOne<{ id: string }>(
      'SELECT id FROM public.auth_users WHERE email = $1 LIMIT 1',
      [email]
    )
    if (existing) {
      throw AppError.conflict('An account with this email already exists.')
    }

    const passwordHash = await hashPassword(parsed.password)
    const verifyToken = generateOpaqueToken(24)
    const verifyTokenHash = hashToken(verifyToken)
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)

    const userId = await withTransaction(async (client) => {
      const meta = {
        full_name: parsed.fullName,
        user_category: parsed.userCategory,
        department_id: parsed.departmentId || null,
        student_or_staff_id: parsed.studentOrStaffId || null,
      }

      const res = await client.query<{ id: string }>(
        `INSERT INTO public.auth_users (
           email, password_hash, raw_user_meta_data,
           email_verification_token_hash, email_verification_expires_at
         ) VALUES ($1, $2, $3::jsonb, $4, $5)
         RETURNING id`,
        [email, passwordHash, JSON.stringify(meta), verifyTokenHash, expiresAt.toISOString()]
      )
      return res.rows[0].id
    })

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
    const confirmUrl = `${siteUrl}/api/auth/confirm?token=${encodeURIComponent(verifyToken)}`

    await enqueueNotification({
      recipientUserId: userId,
      eventType: 'auth.verify_email',
      title: 'Verify your RUET Room Reservation email',
      body: `Click the following link to verify your email address:\n\n${confirmUrl}\n\nNote: Email confirmation verifies mailbox ownership only; institutional verification is reviewed separately.`,
      idempotencyKey: `auth.verify_email:${userId}:${verifyTokenHash.slice(0, 12)}`,
      channels: ['email'],
    })

    const dispatch = await processEmailQueue(5)
    await recordAuditEvent({
      actorId: userId,
      action: 'auth.signup',
      entityType: 'auth_user',
      entityId: userId,
      changesAfter: { email, user_category: parsed.userCategory },
      ipAddress: ip,
      userAgent: request.headers.get('user-agent'),
    })

    const isDevLocal = process.env.NODE_ENV !== 'production' && dispatch.mode === 'dev_log'

    return NextResponse.json(
      {
        success: true,
        message: 'Account created. Please check your email to confirm your address.',
        email,
        ...(isDevLocal ? { devVerificationUrl: confirmUrl } : {}),
      },
      { status: 201 }
    )
  } catch (err) {
    return handleApiError(err)
  }
}
