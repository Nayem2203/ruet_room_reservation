import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { handleApiError } from '@/backend/errors/http-handler'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const search = searchParams.get('q')?.trim().toLowerCase() || ''
    const orgType = searchParams.get('type') || 'all'
    const deptId = searchParams.get('departmentId') || 'all'

    const params: unknown[] = []
    const conditions: string[] = [`o.verification_status = 'verified'`]

    if (orgType !== 'all') {
      params.push(orgType)
      conditions.push(`o.organization_type = $${params.length}`)
    }
    if (deptId !== 'all') {
      params.push(deptId)
      conditions.push(`o.department_id = $${params.length}`)
    }
    if (search) {
      params.push(`%${search}%`)
      conditions.push(
        `(LOWER(o.name) LIKE $${params.length} OR LOWER(COALESCE(o.description, '')) LIKE $${params.length})`
      )
    }

    const { rows } = await query(
      `SELECT o.id, o.name, o.slug, o.organization_type, o.department_id, o.description,
              o.official_contact_email, o.website_url, o.verification_status,
              CASE WHEN d.id IS NULL THEN NULL ELSE jsonb_build_object('name', d.name, 'code', d.code) END AS departments
       FROM public.organizations o
       LEFT JOIN public.departments d ON d.id = o.department_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY o.name ASC`,
      params
    )

    return NextResponse.json({ organizations: rows })
  } catch (err) {
    return handleApiError(err)
  }
}
