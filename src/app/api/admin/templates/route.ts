import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, queryOne } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageRoom, getScopedUnitIds, isSuperAdmin } from '@/backend/permissions/authorization'
import { savePrivateFile, validateUploadInput } from '@/backend/storage/local-storage'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const templateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  ownerUnitId: pgUuid(),
  workflowId: pgUuid().nullable().optional(),
  recipientTitle: z.string().trim().min(2).max(200),
  headerText: z.string().trim().min(2).max(200),
  bodyTemplate: z.string().trim().max(3000).nullable().optional(),
  footerText: z.string().trim().max(500),
  effectiveFrom: z.string().optional(),
  effectiveUntil: z.string().nullable().optional(),
  activateImmediately: z.boolean().optional().default(true),
})

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const scopedUnitIds = await getScopedUnitIds(user.id, ['department_admin', 'facility_admin'])
    if (!superAdmin && scopedUnitIds.length === 0) {
      throw AppError.forbidden('Template management requires administrator privileges.')
    }

    const filter = superAdmin ? '' : 'WHERE t.owner_unit_id = ANY($1::uuid[])'
    const params = superAdmin ? [] : [scopedUnitIds]

    const [templatesRes, unitsRes, workflowsRes] = await Promise.all([
      query(
        `SELECT t.*, fu.name AS owner_unit_name, aw.name AS workflow_name
         FROM public.application_templates t
         JOIN public.facility_units fu ON fu.id = t.owner_unit_id
         LEFT JOIN public.approval_workflows aw ON aw.id = t.workflow_id
         ${filter}
         ORDER BY t.owner_unit_id, t.version DESC, t.created_at DESC`,
        params
      ),
      superAdmin
        ? query('SELECT id, name FROM public.facility_units WHERE is_active = TRUE ORDER BY name ASC')
        : query('SELECT id, name FROM public.facility_units WHERE is_active = TRUE AND id = ANY($1::uuid[]) ORDER BY name ASC', [scopedUnitIds]),
      superAdmin
        ? query('SELECT id, name, owner_unit_id FROM public.approval_workflows WHERE is_active = TRUE ORDER BY name ASC')
        : query(
            'SELECT id, name, owner_unit_id FROM public.approval_workflows WHERE is_active = TRUE AND owner_unit_id = ANY($1::uuid[]) ORDER BY name ASC',
            [scopedUnitIds]
          ),
    ])

    return NextResponse.json({
      templates: templatesRes.rows,
      units: unitsRes.rows,
      workflows: workflowsRes.rows,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const contentType = request.headers.get('content-type') || ''
    let rawFields: Record<string, unknown> = {}
    let fileEntry: File | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      rawFields = {
        name: formData.get('name'),
        ownerUnitId: formData.get('ownerUnitId'),
        workflowId: formData.get('workflowId') || null,
        recipientTitle: formData.get('recipientTitle'),
        headerText: formData.get('headerText'),
        bodyTemplate: formData.get('bodyTemplate') || null,
        footerText: formData.get('footerText'),
        effectiveFrom: formData.get('effectiveFrom') || undefined,
        effectiveUntil: formData.get('effectiveUntil') || null,
        activateImmediately: formData.get('activateImmediately') !== 'false',
      }
      const f = formData.get('templateFile')
      if (f instanceof File && f.size > 0) fileEntry = f
    } else {
      rawFields = await request.json()
    }

    const parsed = templateSchema.parse(rawFields)
    if (!(await canManageRoom(user.id, parsed.ownerUnitId))) {
      throw AppError.forbidden('You cannot upload templates for another unit.', 'AUTHORITY_SCOPE_DENIED')
    }

    let storagePath = 'builtin://ruet-standard'
    let mimeType = 'application/pdf'
    if (fileEntry) {
      const buffer = Buffer.from(await fileEntry.arrayBuffer())
      const validated = validateUploadInput(buffer, fileEntry.type, fileEntry.name)
      const saved = await savePrivateFile('application-templates', parsed.ownerUnitId, buffer, validated.ext)
      storagePath = saved.storagePath
      mimeType = fileEntry.type
    }

    const maxVer = await queryOne<{ v: number }>(
      `SELECT COALESCE(MAX(version), 0) AS v
       FROM public.application_templates
       WHERE owner_unit_id = $1 AND name = $2`,
      [parsed.ownerUnitId, parsed.name]
    )
    const nextVersion = (maxVer?.v ?? 0) + 1

    const created = await queryOne<{ id: string }>(
      `INSERT INTO public.application_templates (
         name, owner_unit_id, workflow_id, version, template_storage_path, mime_type,
         recipient_title, header_text, body_template, footer_text, is_active,
         effective_from, effective_until, uploaded_by, approved_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, COALESCE($12::timestamptz, NOW()), $13::timestamptz, $14, $15)
       RETURNING *`,
      [
        parsed.name,
        parsed.ownerUnitId,
        parsed.workflowId || null,
        nextVersion,
        storagePath,
        mimeType,
        parsed.recipientTitle,
        parsed.headerText,
        parsed.bodyTemplate || null,
        parsed.footerText,
        parsed.activateImmediately,
        parsed.effectiveFrom || null,
        parsed.effectiveUntil || null,
        user.id,
        parsed.activateImmediately ? user.id : null,
      ]
    )

    await recordAuditEvent({
      actorId: user.id,
      action: 'template.created',
      entityType: 'application_template',
      entityId: created!.id,
      changesAfter: { name: parsed.name, version: nextVersion, owner_unit_id: parsed.ownerUnitId },
    })

    return NextResponse.json({ template: created }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}
