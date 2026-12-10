import 'server-only'
import { queryOne } from '@/backend/db/pool'
import { readCurrentSession } from './session'
import { AppError } from '@/backend/errors/app-error'

export interface AuthenticatedUser {
  id: string
  email: string
  fullName: string
  emailVerified: boolean
  institutionalStatus: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended'
  userCategory: 'student' | 'faculty' | 'staff' | 'other'
  departmentId: string | null
  studentOrStaffId: string | null
}

/**
 * Retrieves the currently authenticated user from HttpOnly session cookie + PostgreSQL.
 * Returns null if unauthenticated, or throws AppError if required is true.
 */
export async function getAuthenticatedUser(required = false): Promise<AuthenticatedUser | null> {
  const session = await readCurrentSession()

  if (!session) {
    if (required) {
      throw AppError.unauthenticated('Please sign in to perform this action')
    }
    return null
  }

  const row = await queryOne<{
    id: string
    email: string
    email_verified_at: string | null
    full_name: string
    institutional_status: AuthenticatedUser['institutionalStatus']
    user_category: AuthenticatedUser['userCategory']
    department_id: string | null
    student_or_staff_id: string | null
  }>(
    `SELECT u.id, u.email, u.email_verified_at,
            p.full_name, p.institutional_status, p.user_category, p.department_id, p.student_or_staff_id
     FROM public.auth_users u
     JOIN public.profiles p ON p.id = u.id
     WHERE u.id = $1
     LIMIT 1`,
    [session.userId]
  )

  if (!row) {
    if (required) {
      throw AppError.unauthenticated('Please sign in to perform this action')
    }
    return null
  }

  if (required && !row.email_verified_at) {
    throw AppError.forbidden(
      'Please verify your email address before performing this action.',
      'EMAIL_NOT_CONFIRMED'
    )
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    emailVerified: Boolean(row.email_verified_at),
    institutionalStatus: row.institutional_status,
    userCategory: row.user_category,
    departmentId: row.department_id,
    studentOrStaffId: row.student_or_staff_id,
  }
}
