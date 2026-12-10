import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { withUserContext } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

const resubmitSchema = z.object({
  eventTitle: z.string().trim().min(2).max(150),
  purpose: z.string().trim().min(2).max(1500),
  attendees: z.coerce.number().int().min(1),
  setupNotes: z.string().trim().max(1000).nullable().optional(),
  comment: z.string().trim().max(1000).nullable().optional(),
  startAt: z.string().nullable().optional(),
  endAt: z.string().nullable().optional(),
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
    const parsed = resubmitSchema.parse(body)

    await withUserContext(user.id, async (client) => {
      await client.query(
        `SELECT public.resubmit_booking_request(
           $1::uuid, $2::text, $3::text, $4::integer, $5::text, $6::text, $7::timestamptz, $8::timestamptz
         )`,
        [
          id,
          parsed.eventTitle,
          parsed.purpose,
          parsed.attendees,
          parsed.setupNotes ?? null,
          parsed.comment ?? null,
          parsed.startAt ?? null,
          parsed.endAt ?? null,
        ]
      )
    })

    return NextResponse.json({ success: true, status: 'submitted' })
  } catch (err) {
    return handleApiError(err)
  }
}
