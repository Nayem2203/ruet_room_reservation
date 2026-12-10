import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { withUserContext } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { processEmailQueue } from '@/backend/notifications/notification-service'

const decisionSchema = z.object({
  decision: z.enum(['approve', 'reject', 'return']),
  comment: z.string().trim().max(1000).nullable().optional(),
  internalNote: z.string().trim().max(1000).nullable().optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const body = await request.json()
    const parsed = decisionSchema.parse(body)

    const newStatus = await withUserContext(user.id, async (client) => {
      const res = await client.query<{ status: string }>(
        `SELECT public.decide_booking_request($1::uuid, $2::text, $3::text, $4::text) AS status`,
        [id, parsed.decision, parsed.comment || null, parsed.internalNote || null]
      )
      return res.rows[0].status
    })

    await processEmailQueue(5).catch(() => {})
    return NextResponse.json({ success: true, status: newStatus })
  } catch (err) {
    return handleApiError(err)
  }
}
