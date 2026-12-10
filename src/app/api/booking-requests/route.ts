import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne, withUserContext } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { verifyOrganizationBookingEligibility } from '@/backend/permissions/authorization'
import { checkRateLimit } from '@/shared/security/rate-limit'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { processEmailQueue } from '@/backend/notifications/notification-service'
import { pgUuid } from '@/backend/validators/uuid'

const createBookingSchema = z.object({
  roomId: pgUuid('Invalid room ID'),
  mode: z.enum(['individual', 'organization']),
  organizationId: pgUuid().nullable().optional(),
  eventTitle: z.string().trim().min(2, 'Event title is required').max(150),
  purpose: z.string().trim().min(2, 'Purpose is required').max(1500),
  attendees: z.coerce.number().int().min(1, 'Expected attendees must be at least 1'),
  startAt: z.string().min(1, 'Start time is required'),
  endAt: z.string().min(1, 'End time is required'),
  setupNotes: z.string().trim().max(1000).nullable().optional(),
  requestedFacilities: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).optional(),
      })
    )
    .optional()
    .default([]),
  rulesAccepted: z.boolean().optional().default(true),
  isDraft: z.boolean().optional().default(false),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const rl = checkRateLimit(`booking-create:${user.id}`, { limit: 20, windowMs: 10 * 60 * 1000 })
    if (!rl.success) throw AppError.rateLimited()

    const body = await request.json()
    const parsed = createBookingSchema.parse(body)

    // Check configurable institutional verification requirement
    const reqInstSetting = await queryOne<{ value: unknown }>(
      `SELECT value FROM public.app_settings WHERE key = 'require_institutional_verification' LIMIT 1`
    )
    if (reqInstSetting?.value === true && user.institutionalStatus !== 'verified' && !parsed.isDraft) {
      throw AppError.forbidden(
        'Institutional RUET verification is required before submitting booking requests.',
        'INSTITUTIONAL_VERIFICATION_REQUIRED'
      )
    }

    if (parsed.mode === 'organization') {
      if (!parsed.organizationId) {
        throw AppError.badRequest('Select an organization you are authorized to represent.')
      }
      await verifyOrganizationBookingEligibility(user.id, parsed.organizationId)
    }

    const requestId = await withUserContext(user.id, async (client) => {
      const res = await client.query<{ id: string }>(
        `SELECT public.create_booking_request(
           $1::uuid, $2::text, $3::uuid, $4::text, $5::text,
           $6::integer, $7::timestamptz, $8::timestamptz, $9::text,
           $10::boolean, $11::jsonb, $12::boolean
         ) AS id`,
        [
          parsed.roomId,
          parsed.mode,
          parsed.mode === 'organization' ? parsed.organizationId : null,
          parsed.eventTitle,
          parsed.purpose,
          parsed.attendees,
          parsed.startAt,
          parsed.endAt,
          parsed.setupNotes || null,
          parsed.isDraft,
          JSON.stringify(parsed.requestedFacilities),
          parsed.rulesAccepted,
        ]
      )
      return res.rows[0].id
    })

    if (!parsed.isDraft) {
      await processEmailQueue(5).catch(() => {})
    }

    return NextResponse.json({ id: requestId, status: parsed.isDraft ? 'draft' : 'submitted' }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}
