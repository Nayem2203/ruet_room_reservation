import { NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getScopedUnitIds, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const unitIds = await getScopedUnitIds(user.id, ['department_admin', 'facility_admin'])

    if (!superAdmin && unitIds.length === 0) {
      throw AppError.forbidden('Only university or department administrators can review institutional verifications.')
    }

    let sql = `
      SELECT p.id, p.full_name, p.email_normalized, p.student_or_staff_id, p.user_category,
             p.institutional_status, p.institutional_review_note, p.created_at, p.updated_at,
             d.id AS department_id, d.name AS department_name, d.code AS department_code
      FROM public.profiles p
      LEFT JOIN public.departments d ON d.id = p.department_id
      WHERE p.institutional_status IN ('pending', 'unverified', 'rejected', 'verified')
    `
    const params: unknown[] = []

    if (!superAdmin) {
      sql += ` AND p.department_id IN (SELECT department_id FROM public.facility_units WHERE id = ANY($1::uuid[]) AND department_id IS NOT NULL)`
      params.push(unitIds)
    }

    sql += ` ORDER BY (p.institutional_status = 'pending') DESC, p.updated_at DESC LIMIT 200`

    const { rows } = await query(sql, params)
    return NextResponse.json({ profiles: rows })
  } catch (err) {
    return handleApiError(err)
  }
}
