import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne, withTransaction } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { savePrivateFile, validateUploadInput } from '@/backend/storage/local-storage'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'

const resubmitSchema = z.object({
  description: z.string().trim().max(2000).optional(),
  officialContactEmail: z.string().trim().email().nullable().optional().or(z.literal('')),
  websiteUrl: z.string().trim().url().nullable().optional().or(z.literal('')),
  note: z.string().trim().max(1000).optional(),
  documentType: z
    .enum([
      'recognition_letter',
      'committee_list',
      'advisor_endorsement',
      'authorization_letter',
      'other',
    ])
    .default('recognition_letter'),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const org = await queryOne<{
      id: string
      submitted_by: string
      verification_status: string
    }>(
      'SELECT id, submitted_by, verification_status FROM public.organizations WHERE id = $1 LIMIT 1',
      [id]
    )

    if (!org) throw AppError.notFound('Organization registration request not found')
    if (org.submitted_by !== user.id) {
      throw AppError.forbidden('Only the original applicant can resubmit this registration.')
    }
    if (org.verification_status !== 'changes_requested') {
      throw AppError.badRequest('Only applications with requested changes can be resubmitted.')
    }

    const contentType = request.headers.get('content-type') || ''
    let rawFields: Record<string, unknown> = {}
    let fileEntry: File | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      rawFields = {
        description: formData.get('description') || undefined,
        officialContactEmail: formData.get('officialContactEmail') || undefined,
        websiteUrl: formData.get('websiteUrl') || undefined,
        note: formData.get('note') || undefined,
        documentType: formData.get('documentType') || 'recognition_letter',
      }
      const f = formData.get('evidenceFile')
      if (f instanceof File && f.size > 0) {
        fileEntry = f
      }
    } else {
      rawFields = await request.json()
    }

    const parsed = resubmitSchema.parse(rawFields)

    let storedFile: {
      storagePath: string
      originalFilename: string
      mimeType: string
      sizeBytes: number
    } | null = null

    if (fileEntry) {
      const buffer = Buffer.from(await fileEntry.arrayBuffer())
      const validated = validateUploadInput(buffer, fileEntry.type, fileEntry.name)
      const saved = await savePrivateFile('verification-documents', user.id, buffer, validated.ext)
      storedFile = {
        storagePath: saved.storagePath,
        originalFilename: fileEntry.name,
        mimeType: fileEntry.type,
        sizeBytes: validated.sizeBytes,
      }
    }

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE public.organizations
         SET description = COALESCE($2, description),
             official_contact_email = COALESCE($3, official_contact_email),
             website_url = COALESCE($4, website_url),
             verification_status = 'submitted',
             updated_at = NOW()
         WHERE id = $1`,
        [
          org.id,
          parsed.description ?? null,
          parsed.officialContactEmail || null,
          parsed.websiteUrl || null,
        ]
      )

      if (storedFile) {
        await client.query(
          `INSERT INTO public.organization_verification_documents (
             organization_id, uploaded_by, document_type, storage_path,
             original_filename, mime_type, size_bytes, review_status
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')`,
          [
            org.id,
            user.id,
            parsed.documentType,
            storedFile.storagePath,
            storedFile.originalFilename,
            storedFile.mimeType,
            storedFile.sizeBytes,
          ]
        )
      }

      await client.query(
        `INSERT INTO public.organization_registration_reviews (
           organization_id, reviewer_id, action, public_note
         ) VALUES ($1, $2, 'submitted', $3)`,
        [org.id, user.id, parsed.note || 'Applicant resubmitted updated details and/or evidence.']
      )
    })

    await recordAuditEvent({
      actorId: user.id,
      action: 'organization.registration_resubmitted',
      entityType: 'organization',
      entityId: org.id,
    })

    return NextResponse.json({ success: true, status: 'submitted' })
  } catch (err) {
    return handleApiError(err)
  }
}
