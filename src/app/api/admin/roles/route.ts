import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne, withTransaction } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const grantSchema = z.object({
  userId: pgUuid('Invalid user ID'),
  roleKey: z.enum([
    'super_admin',
    'department_admin',
    'facility_admin',
    'approver',
    'auditor',
  ]),
  departmentId: pgUuid('Invalid department ID').nullable().optional(),
  facilityUnitId: pgUuid('Invalid facility unit ID').nullable().optional(),
  replaceExistingUnitAdmin: z.boolean().optional().default(false),
})

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Super Admin privileges required.')
    }

    const [profilesRes, deptsRes, unitsRes, assignmentsRes] = await Promise.all([
      query(
        `SELECT p.id, p.full_name, p.email_normalized, p.user_category, p.institutional_status,
                p.student_or_staff_id, p.department_id,
                CASE WHEN d.id IS NULL THEN NULL ELSE jsonb_build_object('name', d.name, 'code', d.code) END AS departments
         FROM public.profiles p
         LEFT JOIN public.departments d ON d.id = p.department_id
         ORDER BY p.full_name ASC`
      ),
      query('SELECT id, name, code FROM public.departments WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, name, unit_type, department_id FROM public.facility_units WHERE is_active = TRUE ORDER BY name ASC'),
      query(
        `SELECT ra.id, ra.user_id, ra.role_key, ra.scope_type, ra.scope_id, ra.valid_from, ra.created_at,
                jsonb_build_object('id', p.id, 'full_name', p.full_name, 'email_normalized', p.email_normalized) AS profiles
         FROM public.role_assignments ra
         JOIN public.profiles p ON p.id = ra.user_id
         WHERE ra.revoked_at IS NULL
         ORDER BY ra.created_at DESC`
      ),
    ])

    return NextResponse.json({
      profiles: profilesRes.rows,
      departments: deptsRes.rows,
      facilityUnits: unitsRes.rows,
      assignments: assignmentsRes.rows,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Only Super Admins can grant administrative roles.')
    }

    const body = await request.json()
    const parsed = grantSchema.parse(body)

    let scopeType: 'global' | 'facility_unit' = 'global'
    let scopeId: string | null = null

    if (['department_admin', 'approver', 'facility_admin'].includes(parsed.roleKey)) {
      if (parsed.facilityUnitId) {
        scopeType = 'facility_unit'
        scopeId = parsed.facilityUnitId
      } else if (parsed.departmentId) {
        const dept = await queryOne<{ id: string; name: string }>(
          'SELECT id, name FROM public.departments WHERE id = $1 LIMIT 1',
          [parsed.departmentId]
        )
        if (!dept) throw AppError.notFound('Department not found')

        let unit = await queryOne<{ id: string }>(
          `SELECT id FROM public.facility_units WHERE department_id = $1 AND unit_type = 'department' LIMIT 1`,
          [dept.id]
        )
        if (!unit) {
          unit = await queryOne<{ id: string }>(
            `INSERT INTO public.facility_units (name, unit_type, department_id, is_active)
             VALUES ($1, 'department', $2, TRUE) RETURNING id`,
            [`Department of ${dept.name}`, dept.id]
          )
        }
        scopeType = 'facility_unit'
        scopeId = unit!.id
      } else if (parsed.roleKey !== 'facility_admin') {
        throw AppError.badRequest('Select a department or facility unit for scoped roles.')
      }
    }

    const assignmentId = await withTransaction(async (client) => {
      if (parsed.replaceExistingUnitAdmin && scopeType === 'facility_unit' && scopeId) {
        await client.query(
          `UPDATE public.role_assignments
           SET revoked_at = NOW()
           WHERE role_key = $1 AND scope_type = 'facility_unit' AND scope_id = $2 AND revoked_at IS NULL`,
          [parsed.roleKey, scopeId]
        )
      }

      const dup = await client.query<{ id: string }>(
        `SELECT id FROM public.role_assignments
         WHERE user_id = $1 AND role_key = $2 AND scope_type = $3
           AND (($4::uuid IS NULL AND scope_id IS NULL) OR scope_id = $4::uuid)
           AND revoked_at IS NULL
         LIMIT 1`,
        [parsed.userId, parsed.roleKey, scopeType, scopeId]
      )
      if (dup.rows.length > 0) {
        throw AppError.conflict('This user already holds this active role assignment.')
      }

      const ins = await client.query<{ id: string }>(
        `INSERT INTO public.role_assignments (user_id, role_key, scope_type, scope_id, granted_by, valid_from)
         VALUES ($1, $2, $3, $4, $5, NOW())
         RETURNING id`,
        [parsed.userId, parsed.roleKey, scopeType, scopeId, user.id]
      )

      await client.query(
        `UPDATE public.profiles
         SET institutional_status = 'verified',
             institutional_verified_at = COALESCE(institutional_verified_at, NOW()),
             institutional_verified_by = COALESCE(institutional_verified_by, $2),
             department_id = COALESCE($3, department_id),
             updated_at = NOW()
         WHERE id = $1`,
        [parsed.userId, user.id, parsed.departmentId ?? null]
      )

      return ins.rows[0].id
    })

    await recordAuditEvent({
      actorId: user.id,
      action: 'role.granted',
      entityType: 'role_assignment',
      entityId: assignmentId,
      changesAfter: { user_id: parsed.userId, role_key: parsed.roleKey, scope_type: scopeType, scope_id: scopeId },
    })

    return NextResponse.json({ id: assignmentId }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Only Super Admins can revoke roles.')
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) throw AppError.badRequest('Assignment id is required')

    const existing = await queryOne<{ id: string; user_id: string; role_key: string }>(
      'SELECT id, user_id, role_key FROM public.role_assignments WHERE id = $1 LIMIT 1',
      [id]
    )
    if (!existing) throw AppError.notFound('Role assignment not found')
    if (existing.role_key === 'super_admin' && existing.user_id === user.id) {
      throw AppError.badRequest('You cannot revoke your own Super Admin role.')
    }

    await query('UPDATE public.role_assignments SET revoked_at = NOW() WHERE id = $1', [id])

    await recordAuditEvent({
      actorId: user.id,
      action: 'role.revoked',
      entityType: 'role_assignment',
      entityId: id,
      changesBefore: { role_key: existing.role_key, user_id: existing.user_id },
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err)
  }
}
