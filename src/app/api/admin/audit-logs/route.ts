import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getUserActiveRoles, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const roles = await getUserActiveRoles(user.id)
    const isAuditor = roles.some((r) => r.role_key === 'auditor')
    if (!superAdmin && !isAuditor) {
      throw AppError.forbidden('Audit logs require Super Admin or Security Auditor credentials.')
    }

    const { searchParams } = new URL(request.url)
    const actionFilter = searchParams.get('action')?.trim().toLowerCase() || 'all'
    const q = searchParams.get('q')?.trim().toLowerCase() || ''

    const params: unknown[] = []
    const conditions: string[] = []

    if (actionFilter !== 'all') {
      params.push(`%${actionFilter}%`)
      conditions.push(`LOWER(al.action) LIKE $${params.length}`)
    }
    if (q) {
      params.push(`%${q}%`)
      const idx = params.length
      conditions.push(
        `(LOWER(al.action) LIKE $${idx} OR LOWER(al.entity_type) LIKE $${idx} OR LOWER(COALESCE(p.full_name, '')) LIKE $${idx} OR LOWER(COALESCE(p.email_normalized, '')) LIKE $${idx})`
      )
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const { rows } = await query(
      `SELECT al.id, al.action, al.entity_type, al.entity_id, al.created_at,
              al.changes_before, al.changes_after, al.ip_address,
              CASE WHEN p.id IS NULL THEN NULL ELSE jsonb_build_object('full_name', p.full_name, 'email_normalized', p.email_normalized) END AS actor
       FROM public.audit_logs al
       LEFT JOIN public.profiles p ON p.id = al.actor_id
       ${where}
       ORDER BY al.created_at DESC
       LIMIT 200`,
      params
    )

    return NextResponse.json({ logs: rows })
  } catch (err) {
    return handleApiError(err)
  }
}
