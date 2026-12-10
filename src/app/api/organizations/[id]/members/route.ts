import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageOrganizationMembers } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const isUuid = UUID_REGEX.test(id)

    const org = await queryOne<{
      id: string
      name: string
      slug: string
      verification_status: string
      current_committee_valid_from: string | null
      current_committee_valid_until: string | null
    }>(
      `SELECT id, name, slug, verification_status, current_committee_valid_from, current_committee_valid_until
       FROM public.organizations
       WHERE ${isUuid ? 'id = $1' : 'slug = $1'}
       LIMIT 1`,
      [id]
    )

    if (!org) throw AppError.notFound('Organization not found')

    const allowed = await canManageOrganizationMembers(user.id, org.id)
    if (!allowed) {
      throw AppError.forbidden('Only authorized organization admins or super admins can manage members.')
    }

    const { rows: members } = await query(
      `SELECT m.id, m.user_id, m.organization_role, m.membership_status,
              m.can_apply_for_bookings, m.valid_from, m.valid_until,
              m.requested_at, m.decided_at, m.notes,
              jsonb_build_object(
                'full_name', p.full_name,
                'email_normalized', p.email_normalized,
                'student_or_staff_id', p.student_or_staff_id
              ) AS profiles
       FROM public.organization_memberships m
       JOIN public.profiles p ON p.id = m.user_id
       WHERE m.organization_id = $1
       ORDER BY (m.membership_status = 'requested') DESC, m.created_at DESC`,
      [org.id]
    )

    return NextResponse.json({ organization: org, members })
  } catch (err) {
    return handleApiError(err)
  }
}
