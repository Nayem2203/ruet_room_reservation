import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getUserActiveRoles } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { pgUuid } from '@/backend/validators/uuid'

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  departmentId: pgUuid('Invalid department').nullable().optional(),
  studentOrStaffId: z.string().trim().max(50).nullable().optional(),
  notifyInApp: z.boolean().optional(),
  notifyEmail: z.boolean().optional(),
})

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const isStudent = user.userCategory === 'student'

    const [profile, membershipsRes, roles] = await Promise.all([
      queryOne(
        `SELECT p.*,
                CASE WHEN d.id IS NULL THEN NULL ELSE jsonb_build_object('id', d.id, 'name', d.name, 'code', d.code) END AS departments
         FROM public.profiles p
         LEFT JOIN public.departments d ON d.id = p.department_id
         WHERE p.id = $1
         LIMIT 1`,
        [user.id]
      ),
      isStudent
        ? query(
            `SELECT m.*,
                    jsonb_build_object('id', o.id, 'name', o.name, 'slug', o.slug, 'verification_status', o.verification_status) AS organizations
             FROM public.organization_memberships m
             JOIN public.organizations o ON o.id = m.organization_id
             WHERE m.user_id = $1
             ORDER BY m.created_at DESC`,
            [user.id]
          )
        : Promise.resolve({ rows: [] }),
      getUserActiveRoles(user.id),
    ])

    return NextResponse.json({
      profile,
      emailVerified: user.emailVerified,
      memberships: membershipsRes.rows,
      roles: roles.map((r) => r.role_key),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const body = await request.json()
    const parsed = updateProfileSchema.parse(body)

    const updated = await queryOne(
      `UPDATE public.profiles
       SET full_name = COALESCE($2, full_name),
           department_id = CASE WHEN $3::boolean THEN $4 ELSE department_id END,
           student_or_staff_id = CASE WHEN $5::boolean THEN $6 ELSE student_or_staff_id END,
           notify_in_app = COALESCE($7, notify_in_app),
           notify_email = COALESCE($8, notify_email),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        user.id,
        parsed.fullName ?? null,
        parsed.departmentId !== undefined,
        parsed.departmentId ?? null,
        parsed.studentOrStaffId !== undefined,
        parsed.studentOrStaffId ?? null,
        parsed.notifyInApp ?? null,
        parsed.notifyEmail ?? null,
      ]
    )

    return NextResponse.json({ profile: updated })
  } catch (err) {
    return handleApiError(err)
  }
}
