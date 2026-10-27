import { createAdminClient } from '@/lib/supabase/admin'
import type { Json } from '@/types/database.types'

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

  const sensitiveKeys = ['password', 'token', 'secret', 'key', 'credential', 'auth']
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
    const admin = createAdminClient()

    await admin.from('audit_logs').insert({
      actor_id: params.actorId || null,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId,
      request_correlation_id: params.requestCorrelationId || null,
      changes_before: sanitizePayload(params.changesBefore),
      changes_after: sanitizePayload(params.changesAfter),
      ip_address: params.ipAddress || null,
      user_agent: params.userAgent || null,
    })
  } catch (err) {
    // Audit logging failure must be logged to stderr without crashing the critical path
    console.error('[AUDIT_LOG_FAILURE] Failed to record audit log event:', err)
  }
}
