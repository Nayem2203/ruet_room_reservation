import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne, withTransaction } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { checkRateLimit } from '@/shared/security/rate-limit'
import { savePrivateFile, validateUploadInput } from '@/backend/storage/local-storage'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const DSW_FACILITY_UNIT_ID = 'c0000001-0000-0000-0000-000000000001'

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Organization name is required').max(150),
  slug: z
    .string()
    .trim()
    .min(2, 'Identifier slug is required')
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  organizationType: z.enum([
    'department_club',
    'central_club',
    'university_society',
    'student_team',
    'department_unit',
    'other',
  ]),
  departmentId: pgUuid('Invalid department').nullable().optional(),
  description: z.string().trim().max(2000).optional(),
  officialContactEmail: z.string().trim().email('Official contact email is required'),
  websiteUrl: z.string().trim().url().nullable().optional().or(z.literal('')),
  claimedRole: z
    .enum(['president', 'general_secretary', 'advisor'])
    .default('president'),
  advisorName: z.string().trim().max(150).optional(),
  validFrom: z.string().optional(),
  validUntil: z.string().optional(),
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

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()
    if (user.userCategory !== 'student' && user.userCategory !== 'faculty') {
      throw AppError.forbidden(
        'Only RUET students (President or General Secretary) or faculty (Faculty Advisor) can register a club or organization.'
      )
    }

    const rl = checkRateLimit(`org-reg:${user.id}`, { limit: 5, windowMs: 15 * 60 * 1000 })
    if (!rl.success) {
      throw AppError.rateLimited()
    }

    const contentType = request.headers.get('content-type') || ''
    let rawFields: Record<string, unknown> = {}
    let fileEntry: File | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      rawFields = {
        name: formData.get('name'),
        slug: formData.get('slug'),
        organizationType: formData.get('organizationType'),
        departmentId: formData.get('departmentId') || null,
        description: formData.get('description') || '',
        officialContactEmail: formData.get('officialContactEmail') || '',
        websiteUrl: formData.get('websiteUrl') || null,
        claimedRole: formData.get('claimedRole') || 'president',
        advisorName: formData.get('advisorName') || '',
        validFrom: formData.get('validFrom') || undefined,
        validUntil: formData.get('validUntil') || undefined,
        documentType: formData.get('documentType') || 'recognition_letter',
      }
      const f = formData.get('evidenceFile')
      if (f instanceof File && f.size > 0) {
        fileEntry = f
      }
    } else {
      rawFields = await request.json()
    }

    const parsed = registerSchema.parse(rawFields)

    if (user.userCategory === 'student' && parsed.claimedRole === 'advisor') {
      throw AppError.forbidden('Students can only register a club as President or General Secretary.')
    }
    if (user.userCategory === 'faculty' && parsed.claimedRole !== 'advisor') {
      throw AppError.forbidden('Faculty accounts can only register a club as Faculty Advisor.')
    }
    if (parsed.organizationType === 'department_club' && !parsed.departmentId) {
      throw AppError.badRequest('Affiliated department is required for a departmental club.')
    }

    // Determine initial verification authority unit:
    // Departmental clubs start at their department unit (Stage 1), then forward to Central DSW (Stage 2).
    // Central clubs route directly to Central DSW Office.
    let authorityUnitId: string | null = null
    if (parsed.organizationType === 'department_club' && parsed.departmentId) {
      const deptUnit = await queryOne<{ id: string }>(
        `SELECT id FROM public.facility_units WHERE department_id = $1 AND unit_type = 'department' LIMIT 1`,
        [parsed.departmentId]
      )
      authorityUnitId = deptUnit?.id ?? DSW_FACILITY_UNIT_ID
    } else {
      const dswUnit = await queryOne<{ id: string }>(
        `SELECT id FROM public.facility_units WHERE id = $1::uuid LIMIT 1`,
        [DSW_FACILITY_UNIT_ID]
      )
      authorityUnitId = dswUnit?.id ?? DSW_FACILITY_UNIT_ID
    }

    // Validate and store evidence file privately if provided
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

    const committeeStart =
      parsed.validFrom && parsed.validFrom.trim()
        ? parsed.validFrom.trim()
        : new Date().toISOString().split('T')[0]

    const orgId = await withTransaction(async (client) => {
      const orgRes = await client.query<{ id: string }>(
        `INSERT INTO public.organizations (
           name, slug, organization_type, department_id, description,
           official_contact_email, website_url, verification_status,
           verification_authority_unit_id, submitted_by,
           current_committee_valid_from, current_committee_valid_until
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'submitted', $8, $9, $10, $11)
         RETURNING id`,
        [
          parsed.name,
          parsed.slug,
          parsed.organizationType,
          parsed.organizationType === 'department_club' ? parsed.departmentId || null : null,
          parsed.description || '',
          parsed.officialContactEmail || null,
          parsed.websiteUrl || null,
          authorityUnitId,
          user.id,
          committeeStart,
          parsed.validUntil || null,
        ]
      )
      const createdOrgId = orgRes.rows[0].id

      if (storedFile) {
        await client.query(
          `INSERT INTO public.organization_verification_documents (
             organization_id, uploaded_by, document_type, storage_path,
             original_filename, mime_type, size_bytes, review_status
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')`,
          [
            createdOrgId,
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
        `INSERT INTO public.organization_memberships (
           organization_id, user_id, organization_role, membership_status,
           can_apply_for_bookings, valid_from, valid_until, notes
         ) VALUES ($1, $2, $3, 'requested', FALSE, $4, $5, $6)`,
        [
          createdOrgId,
          user.id,
          parsed.claimedRole,
          committeeStart,
          parsed.validUntil || null,
          `Proposed representative for registration (Claimed: ${parsed.claimedRole}${
            parsed.advisorName ? `, Advisor: ${parsed.advisorName}` : ''
          })`,
        ]
      )

      await client.query(
        `INSERT INTO public.organization_registration_reviews (
           organization_id, reviewer_id, action, public_note
         ) VALUES ($1, $2, 'submitted', 'Registration application submitted by proposed representative.')`,
        [createdOrgId, user.id]
      )

      return createdOrgId
    })

    await recordAuditEvent({
      actorId: user.id,
      action: 'organization.registration_submitted',
      entityType: 'organization',
      entityId: orgId,
      changesAfter: { name: parsed.name, slug: parsed.slug, type: parsed.organizationType },
    })

    return NextResponse.json({ id: orgId, status: 'submitted' }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}
