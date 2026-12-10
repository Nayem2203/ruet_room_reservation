import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { withUserContext } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

const cancelSchema = z.object({
  reason: z.string().trim().max(500).nullable().optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    let reason: string | null = null
    try {
      const body = await request.json()
      const parsed = cancelSchema.parse(body)
      reason = parsed.reason ?? null
    } catch {
      reason = null
    }

    await withUserContext(user.id, async (client) => {
      await client.query('SELECT public.cancel_booking_request($1::uuid, $2::text)', [id, reason])
    })

    return NextResponse.json({ success: true, status: 'cancelled' })
  } catch (err) {
    return handleApiError(err)
  }
}
