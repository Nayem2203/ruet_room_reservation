import 'server-only'
import { query, queryOne } from '@/backend/db/pool'
import { savePrivateFile } from '@/backend/storage/local-storage'
import { renderBookingApplicationPdf } from './application-pdf'
import { AppError } from '@/backend/errors/app-error'

export interface GeneratedDocumentRecord {
  id: string
  booking_request_id: string
  template_id: string | null
  template_version: number
  storage_path: string
  file_hash: string
  document_type: 'application' | 'revised_application' | 'approval_certificate'
  version: number
  generated_by: string
  generated_at: string
}

export async function generateAndStoreBookingPdf(
  bookingRequestId: string,
  actorUserId: string
): Promise<{ buffer: Buffer; document: GeneratedDocumentRecord }> {
  const req = await queryOne<{
    id: string
    request_code: string
    status: string
    booking_mode: 'individual' | 'organization'
    event_title: string
    purpose: string
    expected_attendees: number
    start_at: string
    end_at: string
    setup_notes: string | null
    requested_facilities: { name: string; quantity?: number }[] | null
    submitted_at: string | null
    final_decided_at: string | null
    final_decision_note: string | null
    applicant_contact_snapshot: Record<string, unknown> | null
    room_owner_snapshot: Record<string, unknown> | null
    organization_snapshot: Record<string, unknown> | null
    room_id: string
    room_name: string
    room_code: string
    building: string
    floor: string
    capacity: number
    owner_unit_id: string
    approval_workflow_id: string | null
  }>(
    `SELECT br.id, br.request_code, br.status, br.booking_mode, br.event_title, br.purpose,
            br.expected_attendees, br.start_at, br.end_at, br.setup_notes, br.requested_facilities,
            br.submitted_at, br.final_decided_at, br.final_decision_note,
            br.applicant_contact_snapshot, br.room_owner_snapshot, br.organization_snapshot,
            r.id AS room_id, r.name AS room_name, r.room_code, r.building, r.floor, r.capacity,
            r.owner_unit_id, r.approval_workflow_id
     FROM public.booking_requests br
     JOIN public.rooms r ON r.id = br.room_id
     WHERE br.id = $1
     LIMIT 1`,
    [bookingRequestId]
  )

  if (!req) {
    throw AppError.notFound('Booking request not found')
  }

  // Resolve active template for workflow or owner unit
  const template = await queryOne<{
    id: string
    name: string
    version: number
    recipient_title: string
    header_text: string
    body_template: string | null
    footer_text: string
  }>(
    `SELECT id, name, version, recipient_title, header_text, body_template, footer_text
     FROM public.application_templates
     WHERE owner_unit_id = $1
       AND is_active = TRUE
       AND effective_from <= NOW()
       AND (effective_until IS NULL OR effective_until >= NOW())
       AND (workflow_id IS NULL OR workflow_id = $2)
     ORDER BY (workflow_id = $2) DESC NULLS LAST, version DESC, created_at DESC
     LIMIT 1`,
    [req.owner_unit_id, req.approval_workflow_id]
  )

  // Public timeline only (no internal_note!)
  const { rows: timeline } = await query<{
    action: string
    step_order: number
    public_comment: string | null
    created_at: string
  }>(
    `SELECT action, step_order, public_comment, created_at
     FROM public.approval_actions
     WHERE booking_request_id = $1
     ORDER BY created_at ASC`,
    [req.id]
  )

  const buffer = await renderBookingApplicationPdf({
    id: req.id,
    request_code: req.request_code,
    status: req.status,
    booking_mode: req.booking_mode,
    event_title: req.event_title,
    purpose: req.purpose,
    expected_attendees: req.expected_attendees,
    start_at: req.start_at,
    end_at: req.end_at,
    setup_notes: req.setup_notes,
    requested_facilities: Array.isArray(req.requested_facilities) ? req.requested_facilities : [],
    submitted_at: req.submitted_at,
    final_decided_at: req.final_decided_at,
    final_decision_note: req.final_decision_note,
    applicant_contact_snapshot: req.applicant_contact_snapshot as never,
    room_owner_snapshot: req.room_owner_snapshot as never,
    organization_snapshot: req.organization_snapshot as never,
    room: {
      name: req.room_name,
      room_code: req.room_code,
      building: req.building,
      floor: req.floor,
      capacity: req.capacity,
    },
    timeline,
    template: template
      ? {
          id: template.id,
          name: template.name,
          version: template.version,
          recipient_title: template.recipient_title,
          header_text: template.header_text,
          body_template: template.body_template,
          footer_text: template.footer_text,
        }
      : undefined,
  })

  const docType: GeneratedDocumentRecord['document_type'] =
    req.status === 'approved'
      ? 'approval_certificate'
      : timeline.some((t) => t.action === 'resubmitted')
      ? 'revised_application'
      : 'application'

  const existingCount = await queryOne<{ cnt: string }>(
    'SELECT COUNT(*)::text AS cnt FROM public.application_documents WHERE booking_request_id = $1',
    [req.id]
  )
  const nextVersion = Number(existingCount?.cnt ?? '0') + 1

  const { storagePath, fileHash } = await savePrivateFile(
    'generated-applications',
    req.id,
    buffer,
    'pdf'
  )

  const inserted = await queryOne<GeneratedDocumentRecord>(
    `INSERT INTO public.application_documents (
       booking_request_id, template_id, template_version, storage_path,
       file_hash, document_type, version, generated_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      req.id,
      template?.id ?? null,
      template?.version ?? 1,
      storagePath,
      fileHash,
      docType,
      nextVersion,
      actorUserId,
    ]
  )

  if (!inserted) {
    throw AppError.internal('Failed to persist generated application document record')
  }

  return { buffer, document: inserted }
}
