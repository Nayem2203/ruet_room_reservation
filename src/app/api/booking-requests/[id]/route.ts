import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne, withUserContext } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canApproveRoom, getScopedUnitIds } from '@/backend/permissions/authorization'
import { signStorageToken } from '@/backend/storage/local-storage'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'

const updateDraftSchema = z.object({
  eventTitle: z.string().trim().min(2).max(150).optional(),
  purpose: z.string().trim().min(2).max(1500).optional(),
  attendees: z.coerce.number().int().min(1).optional(),
  startAt: z.string().optional(),
  endAt: z.string().optional(),
  setupNotes: z.string().trim().max(1000).nullable().optional(),
  requestedFacilities: z
    .array(z.object({ name: z.string().trim().min(1), quantity: z.coerce.number().int().min(1).optional() }))
    .optional(),
  rulesAccepted: z.boolean().optional(),
})

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const req = await queryOne<{
      id: string
      applicant_user_id: string
      owner_unit_id: string
      approval_workflow_id: string | null
      security_notified_at: string | null
      [key: string]: unknown
    }>(
      `SELECT br.*, r.owner_unit_id, r.approval_workflow_id,
              jsonb_build_object(
                'name', r.name,
                'room_code', r.room_code,
                'building', r.building,
                'floor', r.floor,
                'capacity', r.capacity
              ) AS rooms
       FROM public.booking_requests br
       JOIN public.rooms r ON r.id = br.room_id
       WHERE br.id = $1
       LIMIT 1`,
      [id]
    )

    if (!req) {
      throw AppError.notFound('Booking request not found')
    }

    const isApplicant = req.applicant_user_id === user.id
    let isApprover = await canApproveRoom(user.id, req.owner_unit_id)
    let isSecurityObserver = false

    if (!isApprover) {
      const scopedUnits = await getScopedUnitIds(user.id, ['department_admin', 'facility_admin', 'approver'])
      if (scopedUnits.length > 0 && req.approval_workflow_id) {
        const stepMatch = await queryOne<{ id: string }>(
          `SELECT id
           FROM public.approval_workflow_steps
           WHERE workflow_id = $1 AND is_active = TRUE AND approver_scope_unit_id = ANY($2::uuid[])
           LIMIT 1`,
          [req.approval_workflow_id, scopedUnits]
        )
        if (stepMatch) isApprover = true
      }
      if (!isApprover && scopedUnits.length > 0 && req.security_notified_at) {
        const secUnitMatch = await queryOne<{ id: string }>(
          `SELECT id FROM public.facility_units
           WHERE id = ANY($1::uuid[]) AND (id = 'c0000001-0000-0000-0000-000000000023'::uuid OR name ILIKE '%Security Office%')
           LIMIT 1`,
          [scopedUnits]
        )
        if (secUnitMatch) isSecurityObserver = true
      }
    }

    if (!isApplicant && !isApprover && !isSecurityObserver) {
      throw AppError.forbidden('You do not have permission to view this booking request.')
    }

    const [actionsRes, docsRes, canActRes] = await Promise.all([
      query(
        `SELECT aa.id, aa.action, aa.step_order, aa.public_comment, ${isApprover ? 'aa.internal_note,' : ''} aa.created_at, aa.actor_id,
                p.full_name AS actor_name
         FROM public.approval_actions aa
         LEFT JOIN public.profiles p ON p.id = aa.actor_id
         WHERE aa.booking_request_id = $1
         ORDER BY aa.created_at ASC`,
        [id]
      ),
      query<{
        id: string
        document_type: string
        template_version: number
        version: number
        file_hash: string
        generated_at: string
      }>(
        `SELECT id, document_type, template_version, version, file_hash, generated_at
         FROM public.application_documents
         WHERE booking_request_id = $1
         ORDER BY version DESC, generated_at DESC`,
        [id]
      ),
      withUserContext(user.id, async (client) => {
        const res = await client.query<{ can_act: boolean }>(
          'SELECT public.can_act_on_request($1) AS can_act',
          [id]
        )
        return res.rows[0]?.can_act === true
      }),
    ])

    const documents = docsRes.rows.map((d) => ({
      ...d,
      downloadUrl: `/api/booking-requests/${id}/pdf?docId=${d.id}&token=${encodeURIComponent(signStorageToken(d.id, 300))}`,
    }))

    return NextResponse.json({
      request: req,
      actions: actionsRes.rows,
      documents,
      canAct: canActRes,
      isApplicant,
      isApprover,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const existing = await queryOne<{ id: string; applicant_user_id: string; status: string; room_id: string }>(
      'SELECT id, applicant_user_id, status, room_id FROM public.booking_requests WHERE id = $1 LIMIT 1',
      [id]
    )

    if (!existing) throw AppError.notFound('Booking request not found')
    if (existing.applicant_user_id !== user.id) {
      throw AppError.forbidden('You can only edit your own draft requests.')
    }
    if (existing.status !== 'draft') {
      throw AppError.badRequest('Only draft requests can be edited directly.')
    }

    const body = await request.json()
    const parsed = updateDraftSchema.parse(body)

    const updated = await queryOne(
      `UPDATE public.booking_requests
       SET event_title = COALESCE($2, event_title),
           purpose = COALESCE($3, purpose),
           expected_attendees = COALESCE($4, expected_attendees),
           start_at = COALESCE($5::timestamptz, start_at),
           end_at = COALESCE($6::timestamptz, end_at),
           setup_notes = CASE WHEN $7::boolean THEN $8 ELSE setup_notes END,
           requested_facilities = COALESCE($9::jsonb, requested_facilities),
           rules_accepted = COALESCE($10, rules_accepted),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        id,
        parsed.eventTitle ?? null,
        parsed.purpose ?? null,
        parsed.attendees ?? null,
        parsed.startAt ?? null,
        parsed.endAt ?? null,
        parsed.setupNotes !== undefined,
        parsed.setupNotes ?? null,
        parsed.requestedFacilities ? JSON.stringify(parsed.requestedFacilities) : null,
        parsed.rulesAccepted ?? null,
      ]
    )

    return NextResponse.json({ request: updated })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const existing = await queryOne<{ id: string; applicant_user_id: string; status: string }>(
      'SELECT id, applicant_user_id, status FROM public.booking_requests WHERE id = $1 LIMIT 1',
      [id]
    )

    if (!existing) throw AppError.notFound('Booking request not found')
    if (existing.applicant_user_id !== user.id) {
      throw AppError.forbidden('You can only delete your own drafts.')
    }
    if (existing.status !== 'draft') {
      throw AppError.badRequest('Only draft requests can be deleted. Use cancel for submitted requests.')
    }

    await queryOne('DELETE FROM public.booking_requests WHERE id = $1 RETURNING id', [id])
    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err)
  }
}
