import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query, withTransaction } from '@/backend/db/pool'
import { getAuthenticatedUser } from '@/backend/auth/get-session'
import { canManageRoom, getScopedUnitIds, isSuperAdmin } from '@/backend/permissions/authorization'
import { handleApiError } from '@/backend/errors/http-handler'
import { AppError } from '@/backend/errors/app-error'
import { recordAuditEvent } from '@/backend/audit/audit-logger'
import { pgUuid } from '@/backend/validators/uuid'

const stepInputSchema = z.object({
  stepOrder: z.coerce.number().int().min(1),
  stepName: z.string().trim().min(2).max(100),
  approverRoleKey: z.enum(['department_admin', 'facility_admin', 'approver', 'super_admin']),
  approverScopeUnitId: pgUuid().nullable().optional(),
  requiredApprovalCount: z.coerce.number().int().min(1).default(1),
  canReturnForChanges: z.boolean().default(true),
  canReject: z.boolean().default(true),
})

const createWorkflowSchema = z.object({
  name: z.string().trim().min(2).max(150),
  ownerUnitId: pgUuid(),
  steps: z.array(stepInputSchema).min(1, 'At least one approval step is required'),
})

export async function GET() {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const superAdmin = await isSuperAdmin(user.id)
    const scopedUnitIds = await getScopedUnitIds(user.id, ['department_admin', 'facility_admin'])
    if (!superAdmin && scopedUnitIds.length === 0) {
      throw AppError.forbidden('Workflow access requires administrator privileges.')
    }

    const filter = superAdmin ? '' : 'WHERE aw.owner_unit_id = ANY($1::uuid[])'
    const params = superAdmin ? [] : [scopedUnitIds]

    const [workflowsRes, unitsRes] = await Promise.all([
      query(
        `SELECT aw.*,
                fu.name AS owner_unit_name,
                COALESCE(
                  (
                    SELECT jsonb_agg(
                      jsonb_build_object(
                        'id', s.id,
                        'step_order', s.step_order,
                        'step_name', s.step_name,
                        'approver_role_key', s.approver_role_key,
                        'approver_scope_unit_id', s.approver_scope_unit_id,
                        'required_approval_count', s.required_approval_count,
                        'can_return_for_changes', s.can_return_for_changes,
                        'can_reject', s.can_reject,
                        'is_active', s.is_active
                      )
                      ORDER BY s.step_order ASC
                    )
                    FROM public.approval_workflow_steps s
                    WHERE s.workflow_id = aw.id
                  ),
                  '[]'::jsonb
                ) AS steps
         FROM public.approval_workflows aw
         JOIN public.facility_units fu ON fu.id = aw.owner_unit_id
         ${filter}
         ORDER BY aw.name ASC`,
        params
      ),
      superAdmin
        ? query('SELECT id, name, unit_type FROM public.facility_units WHERE is_active = TRUE ORDER BY name ASC')
        : query('SELECT id, name, unit_type FROM public.facility_units WHERE is_active = TRUE AND id = ANY($1::uuid[]) ORDER BY name ASC', [scopedUnitIds]),
    ])

    return NextResponse.json({ workflows: workflowsRes.rows, units: unitsRes.rows })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(true)
    if (!user) throw AppError.unauthenticated()

    const body = await request.json()
    const parsed = createWorkflowSchema.parse(body)

    if (!(await canManageRoom(user.id, parsed.ownerUnitId))) {
      throw AppError.forbidden('You cannot create workflows for another unit.', 'AUTHORITY_SCOPE_DENIED')
    }

    const workflowId = await withTransaction(async (client) => {
      const wfRes = await client.query<{ id: string }>(
        `INSERT INTO public.approval_workflows (name, owner_unit_id, is_active, version)
         VALUES ($1, $2, TRUE, 1)
         RETURNING id`,
        [parsed.name, parsed.ownerUnitId]
      )
      const wfId = wfRes.rows[0].id

      for (const step of parsed.steps) {
        await client.query(
          `INSERT INTO public.approval_workflow_steps (
             workflow_id, step_order, step_name, approver_role_key,
             approver_scope_unit_id, required_approval_count, can_return_for_changes, can_reject, is_active
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)`,
          [
            wfId,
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
      return wfId
    })

    await recordAuditEvent({
      actorId: user.id,
      action: 'workflow.created',
      entityType: 'approval_workflow',
      entityId: workflowId,
      changesAfter: parsed,
    })

    return NextResponse.json({ id: workflowId }, { status: 201 })
  } catch (err) {
    return handleApiError(err)
  }
}
