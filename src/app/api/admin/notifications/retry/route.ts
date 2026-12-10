import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { isSuperAdmin } from '@/backend/permissions/authorization'
import { processEmailQueue } from '@/backend/notifications/notification-service'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

export async function POST() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (!(await isSuperAdmin(user.id))) {
      throw AppError.forbidden('Super Admin privileges required')
    }

    const result = await processEmailQueue(50)
    return NextResponse.json({ success: true, ...result })
  } catch (err) {
    return handleApiError(err)
  }
}
