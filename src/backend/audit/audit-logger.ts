import { query } from '@/backend/db/pool'
import type { Json } from '@/shared/types/database.types'

export interface AuditEventParams {
  actorId?: string | null
  action: string
  entityType: string
  entityId: string
  requestCorrelationId?: string
  changesBefore?: Record<string, unknown> | null
  changesAfter?: Record<string, unknown> | null
  ipAddress?: string | null
  userAgent?: string | null
}

/**
 * Sanitizes object keys to prevent accidental logging of passwords, tokens, or secrets.
 */
function sanitizePayload(payload?: Record<string, unknown> | null): Json | null {
  if (!payload) return null

  const sensitiveKeys = ['password', 'token', 'secret', 'key', 'credential', 'auth', 'hash']
  const clean: Record<string, unknown> = {}

  for (const [k, v] of Object.entries(payload)) {
    if (sensitiveKeys.some((s) => k.toLowerCase().includes(s))) {
      clean[k] = '[REDACTED]'
    } else {
      clean[k] = v
    }
  }

  return clean as Json
}

/**
 * Records a privileged or security-relevant action into the audit_logs table.
 */
export async function recordAuditEvent(params: AuditEventParams): Promise<void> {
  try {
    const before = sanitizePayload(params.changesBefore)
    const after = sanitizePayload(params.changesAfter)

    await query(
      `INSERT INTO public.audit_logs (
         actor_id, action, entity_type, entity_id, request_correlation_id,
         changes_before, changes_after, ip_address, user_agent
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9)`,
      [
        params.actorId || null,
        params.action,
        params.entityType,
        params.entityId,
        params.requestCorrelationId || null,
        before ? JSON.stringify(before) : null,
        after ? JSON.stringify(after) : null,
        params.ipAddress || null,
        params.userAgent || null,
      ]
    )
  } catch (err) {
    console.error('[AUDIT_LOG_FAILURE] Failed to record audit log event:', err)
  }
}
