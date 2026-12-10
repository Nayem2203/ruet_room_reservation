import { NextResponse } from 'next/server'
import { queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { getScopedUnitIds, getUserActiveRoles } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'

export async function GET() {
  try {
    const user = await getAuthenticatedUser(false)
    if (!user) {
      return NextResponse.json({
        user: null,
        roles: [],
        scopedUnitIds: [],
        unreadCount: 0,
      })
    }

    const [roles, scopedUnitIds, countRow] = await Promise.all([
      getUserActiveRoles(user.id),
      getScopedUnitIds(user.id),
      queryOne<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM public.notifications
         WHERE recipient_user_id = $1 AND channel = 'in_app' AND read_at IS NULL`,
        [user.id]
      ),
    ])

    return NextResponse.json({
      user,
      roles: roles.map((r) => r.role_key),
      roleAssignments: roles,
      scopedUnitIds,
      unreadCount: Number(countRow?.cnt ?? '0'),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
