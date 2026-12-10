import { NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const [membershipsRes, submittedRes] = await Promise.all([
      query(
        `SELECT m.*,
                jsonb_build_object(
                  'id', o.id,
                  'name', o.name,
                  'slug', o.slug,
                  'verification_status', o.verification_status,
                  'organization_type', o.organization_type
                ) AS organizations
         FROM public.organization_memberships m
         JOIN public.organizations o ON o.id = m.organization_id
         WHERE m.user_id = $1
         ORDER BY m.created_at DESC`,
        [user.id]
      ),
      query(
        `SELECT o.id, o.name, o.slug, o.organization_type, o.verification_status, o.created_at, o.updated_at
         FROM public.organizations o
         WHERE o.submitted_by = $1
         ORDER BY o.created_at DESC`,
        [user.id]
      ),
    ])

    return NextResponse.json({
      memberships: membershipsRes.rows,
      submittedOrganizations: submittedRes.rows,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
