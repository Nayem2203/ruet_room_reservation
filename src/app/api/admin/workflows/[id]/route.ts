import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { queryOne, withTransaction } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageRoom } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const updateWorkflowSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  isActive: z.boolean().optional(),
  steps: z
    .array(
      z.object({
        stepOrder: z.coerce.number().int().min(1),
        stepName: z.string().trim().min(2).max(100),
        approverRoleKey: z.enum(['department_admin', 'facility_admin', 'approver', 'super_admin']),
        approverScopeUnitId: pgUuid().nullable().optional(),
        requiredApprovalCount: z.coerce.number().int().min(1).default(1),
        canReturnForChanges: z.boolean().default(true),
        canReject: z.boolean().default(true),
      })
    )
    .optional(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const { id } = await params
    const existing = await queryOne<{ id: string; owner_unit_id: string; version: number }>(
      'SELECT id, owner_unit_id, version FROM public.approval_workflows WHERE id = $1 LIMIT 1',
      [id]
    )
    if (!existing) throw AppError.notFound('Workflow not found')

    if (!(await canManageRoom(user.id, existing.owner_unit_id))) {
      throw AppError.forbidden('You cannot edit workflows outside your assigned unit.', 'AUTHORITY_SCOPE_DENIED')
    }

    const body = await request.json()
    const parsed = updateWorkflowSchema.parse(body)

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE public.approval_workflows
         SET name = COALESCE($2, name),
             is_active = COALESCE($3, is_active),
             version = CASE WHEN $4::boolean THEN version + 1 ELSE version END,
             updated_at = NOW()
         WHERE id = $1`,
        [id, parsed.name ?? null, parsed.isActive ?? null, Boolean(parsed.steps)]
      )

      if (parsed.steps) {
        await client.query('DELETE FROM public.approval_workflow_steps WHERE workflow_id = $1', [id])
        for (const step of parsed.steps) {
          await client.query(
            `INSERT INTO public.approval_workflow_steps (
               workflow_id, step_order, step_name, approver_role_key,
               approver_scope_unit_id, required_approval_count, can_return_for_changes, can_reject, is_active
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)`,
            [
              id,
              step.stepOrder,
              step.stepName,
              step.approverRoleKey,
              step.approverScopeUnitId || null,
              step.requiredApprovalCount,
              step.canReturnForChanges,
              step.canReject,
            ]
          )
        }
      }
    })

    await recordAuditEvent({
      actorId: user.id,
      action: 'workflow.updated',
      entityType: 'approval_workflow',
      entityId: id,
      changesBefore: { version: existing.version },
      changesAfter: parsed,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return handleApiError(err)
  }
}
