import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canApproveRoom, getScopedUnitIds, isSuperAdmin } from '@/backend/permissions/authorization'
import { readPrivateFile, savePrivateFile, validateUploadInput } from '@/backend/storage/local-storage'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { processEmailQueue } from '@/backend/notifications/notification-service'

interface BookingReceiptRow {
  id: string
  request_code: string
  event_title: string
  applicant_user_id: string
  status: string
  current_step_order: number
  payment_status: string
  payment_challan_no: string | null
  payment_amount: string | null
  payment_receipt_path: string | null
  payment_receipt_filename: string | null
  payment_receipt_mime: string | null
  owner_unit_id: string
  approval_workflow_id: string | null
  room_name: string
}

async function canAccessReceipt(userId: string, row: BookingReceiptRow): Promise<boolean> {
  if (row.applicant_user_id === userId) return true
  if (await isSuperAdmin(userId)) return true
  if (await canApproveRoom(userId, row.owner_unit_id)) return true

  const scopedUnits = await getScopedUnitIds(userId, ['department_admin', 'facility_admin', 'approver'])
  if (scopedUnits.length === 0) return false

  if (row.approval_workflow_id) {
    const match = await queryOne<{ id: string }>(
      `SELECT id
       FROM public.approval_workflow_steps
       WHERE workflow_id = $1
         AND is_active = TRUE
         AND approver_scope_unit_id = ANY($2::uuid[])
       LIMIT 1`,
      [row.approval_workflow_id, scopedUnits]
    )
    if (match) return true
  }

  return false
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const row = await queryOne<BookingReceiptRow>(
      `SELECT br.id, br.request_code, br.event_title, br.applicant_user_id, br.status,
              br.current_step_order, br.payment_status, br.payment_challan_no,
              br.payment_amount, br.payment_receipt_path, br.payment_receipt_filename,
              br.payment_receipt_mime, r.owner_unit_id, r.approval_workflow_id, r.name AS room_name
       FROM public.booking_requests br
       JOIN public.rooms r ON r.id = br.room_id
       WHERE br.id = $1
       LIMIT 1`,
      [id]
    )

    if (!row) throw AppError.notFound('Booking request not found')
    if (!(await canAccessReceipt(user.id, row))) {
      throw AppError.forbidden('You do not have permission to view this bank deposit receipt.')
    }
    if (!row.payment_receipt_path) {
      throw AppError.notFound('No bank deposit receipt has been uploaded yet.')
    }

    const buffer = await readPrivateFile(row.payment_receipt_path)
    const filename = (row.payment_receipt_filename || `${row.request_code}-receipt`).replace(/[^a-zA-Z0-9._-]/g, '_')

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': row.payment_receipt_mime || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const row = await queryOne<BookingReceiptRow>(
      `SELECT br.id, br.request_code, br.event_title, br.applicant_user_id, br.status,
              br.current_step_order, br.payment_status, br.payment_challan_no,
              br.payment_amount, br.payment_receipt_path, br.payment_receipt_filename,
              br.payment_receipt_mime, r.owner_unit_id, r.approval_workflow_id, r.name AS room_name
       FROM public.booking_requests br
       JOIN public.rooms r ON r.id = br.room_id
       WHERE br.id = $1
       LIMIT 1`,
      [id]
    )

    if (!row) throw AppError.notFound('Booking request not found')
    if (row.applicant_user_id !== user.id) {
      throw AppError.forbidden('Only the applicant can upload the bank deposit receipt.')
    }
    if (row.status !== 'under_review' || row.payment_status !== 'pending_upload') {
      throw AppError.badRequest('This booking request is not currently awaiting a bank deposit receipt upload.')
    }

    const formData = await request.formData()
    const challanRaw = String(formData.get('challanNumber') ?? '').trim()
    const amountRaw = String(formData.get('amount') ?? '').trim()
    const fileEntry = formData.get('receiptFile')

    if (challanRaw.length < 3 || challanRaw.length > 80) {
      throw AppError.badRequest('Bank challan / receipt number must be between 3 and 80 characters.')
    }

    let parsedAmount: number | null = null
    if (amountRaw) {
      const n = Number(amountRaw)
      if (!Number.isFinite(n) || n <= 0) {
        throw AppError.badRequest('Deposited amount must be a positive number.')
      }
      parsedAmount = Math.round(n * 100) / 100
    }

    if (!(fileEntry instanceof File) || fileEntry.size === 0) {
      throw AppError.badRequest('Please attach your bank deposit receipt (PDF, PNG, or JPG).')
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer())
    let validated: { ext: string; sizeBytes: number; sha256: string }
    try {
      validated = validateUploadInput(buffer, fileEntry.type, fileEntry.name)
    } catch (err) {
      throw AppError.badRequest(err instanceof Error ? err.message : 'Invalid receipt file upload.')
    }

    const saved = await savePrivateFile('payment-receipts', id, buffer, validated.ext)

    await query(
      `UPDATE public.booking_requests
       SET payment_status = 'submitted',
           payment_challan_no = $2,
           payment_amount = $3,
           payment_receipt_path = $4,
           payment_receipt_filename = $5,
           payment_receipt_mime = $6,
           payment_submitted_at = NOW(),
           updated_at = NOW()
       WHERE id = $1`,
      [id, challanRaw, parsedAmount, saved.storagePath, fileEntry.name, fileEntry.type]
    )

    // Notify Venue In-Charge approvers for the current step (or room owner unit approvers)
    const stepScope = row.approval_workflow_id
      ? await queryOne<{ approver_scope_unit_id: string | null }>(
          `SELECT approver_scope_unit_id
           FROM public.approval_workflow_steps
           WHERE workflow_id = $1 AND step_order = $2 AND is_active = TRUE
           LIMIT 1`,
          [row.approval_workflow_id, row.current_step_order]
        )
      : null

    const targetUnitId = stepScope?.approver_scope_unit_id || row.owner_unit_id
    const { rows: nextApprovers } = await query<{ user_id: string }>(
      `SELECT DISTINCT user_id
       FROM public.role_assignments
       WHERE scope_type = 'facility_unit'
         AND scope_id = $1
         AND revoked_at IS NULL
         AND valid_from <= NOW()
         AND (valid_until IS NULL OR valid_until > NOW())`,
      [targetUnitId]
    )

    for (const approver of nextApprovers) {
      await query(
        `INSERT INTO public.notifications (recipient_user_id, channel, event_type, title, body, payload)
         VALUES ($1, 'in_app', 'booking.payment_receipt_submitted', $2, $3, $4::jsonb)`,
        [
          approver.user_id,
          'Bank receipt uploaded — Ready for venue review',
          `${row.request_code} · ${row.room_name} (Challan #${challanRaw})`,
          JSON.stringify({ request_id: id }),
        ]
      )
    }

    await recordAuditEvent({
      actorId: user.id,
      action: 'booking.payment_receipt_submitted',
      entityType: 'booking_request',
      entityId: id,
      changesAfter: {
        challanNumber: challanRaw,
        amount: parsedAmount,
        filename: fileEntry.name,
      },
    })

    await processEmailQueue(5).catch(() => {})

    return NextResponse.json({
      success: true,
      paymentStatus: 'submitted',
      challanNumber: challanRaw,
      amount: parsedAmount,
      filename: fileEntry.name,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
