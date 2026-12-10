import { NextResponse } from 'next/server'
import { query } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (user.userCategory !== 'student') {
      return NextResponse.json({ organizations: [] })
    }

    const { rows } = await query(
      `SELECT o.id, o.name, o.slug, m.organization_role, m.valid_from, m.valid_until
       FROM public.organization_memberships m
       JOIN public.organizations o ON o.id = m.organization_id
       WHERE m.user_id = $1
         AND m.membership_status = 'active'
         AND m.can_apply_for_bookings = TRUE
         AND (m.valid_until IS NULL OR m.valid_until > NOW())
         AND o.verification_status = 'verified'
       ORDER BY o.name ASC`,
      [user.id]
    )

    return NextResponse.json({ organizations: rows })
  } catch (err) {
    return handleApiError(err)
  }
}
