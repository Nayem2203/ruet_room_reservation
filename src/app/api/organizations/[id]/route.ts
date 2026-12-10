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
    const { id } = await params
    const user = await getAuthenticatedUser(false)
    const isUuid = UUID_REGEX.test(id)

    const org = await queryOne<{
      id: string
      name: string
      slug: string
      organization_type: string
      description: string | null
      official_contact_email: string | null
      website_url: string | null
      verification_status: string
      submitted_by: string
      departments: { name: string; code: string } | null
    }>(
      `SELECT o.id, o.name, o.slug, o.organization_type, o.description,
              o.official_contact_email, o.website_url, o.verification_status, o.submitted_by,
              CASE WHEN d.id IS NULL THEN NULL ELSE jsonb_build_object('name', d.name, 'code', d.code) END AS departments
       FROM public.organizations o
       LEFT JOIN public.departments d ON d.id = o.department_id
       WHERE ${isUuid ? 'o.id = $1' : 'o.slug = $1'}
       LIMIT 1`,
      [id]
    )

    if (!org) {
      throw AppError.notFound('Organization not found')
    }

    if (
      org.verification_status !== 'verified' &&
      (!user || org.submitted_by !== user.id)
    ) {
      throw AppError.notFound('Organization not found')
    }

    const canManage = user ? await canManageOrganizationMembers(user.id, org.id) : false

    // Privacy rule: only expose member emails to org admins / super admins, and never expose private pending membership list publicly
    const { rows: members } = await query(
      `SELECT m.id, m.user_id, m.organization_role, m.can_apply_for_bookings,
              p.full_name,
              ${canManage ? 'p.email_normalized' : 'NULL AS email_normalized'}
       FROM public.organization_memberships m
       JOIN public.profiles p ON p.id = m.user_id
       WHERE m.organization_id = $1 AND m.membership_status = 'active'
       ORDER BY m.can_apply_for_bookings DESC, p.full_name ASC`,
      [org.id]
    )

    let myMembership = null
    if (user) {
      myMembership = await queryOne(
        `SELECT id, membership_status, organization_role, can_apply_for_bookings, valid_from, valid_until
         FROM public.organization_memberships
         WHERE organization_id = $1 AND user_id = $2
         ORDER BY created_at DESC
         LIMIT 1`,
        [org.id, user.id]
      )
    }

    return NextResponse.json({
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        organization_type: org.organization_type,
        description: org.description,
        official_contact_email: org.official_contact_email,
        website_url: org.website_url,
        verification_status: org.verification_status,
        departments: org.departments,
      },
      members: members.map((m) => ({
        id: m.id,
        user_id: m.user_id,
        organization_role: m.organization_role,
        can_apply_for_bookings: m.can_apply_for_bookings,
        profiles: {
          full_name: m.full_name,
          ...(canManage ? { email_normalized: m.email_normalized } : {}),
        },
      })),
      myMembership,
      canManage,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
