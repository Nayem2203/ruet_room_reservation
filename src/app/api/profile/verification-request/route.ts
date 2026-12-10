import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const schema = z.object({
  studentOrStaffId: z.string().trim().min(2, 'Student Roll or Staff ID is required').max(50),
  departmentId: pgUuid('Invalid department').optional().nullable(),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    if (user.institutionalStatus === 'verified') {
      throw AppError.badRequest('Your institutional status is already verified.')
    }

    const body = await request.json()
    const parsed = schema.parse(body)

    const updated = await queryOne(
      `UPDATE public.profiles
       SET student_or_staff_id = $2,
           department_id = COALESCE($3, department_id),
           institutional_status = 'pending',
           institutional_review_note = NULL,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, student_or_staff_id, institutional_status, department_id`,
      [user.id, parsed.studentOrStaffId, parsed.departmentId ?? null]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'profile.verification_requested',
      entityType: 'profile',
      entityId: user.id,
      changesAfter: {
        student_or_staff_id: parsed.studentOrStaffId,
        institutional_status: 'pending',
      },
    })

    return NextResponse.json({ profile: updated })
  } catch (err) {
    return handleApiError(err)
  }
}
