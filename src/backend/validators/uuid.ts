import { z } from 'zod'

/**
 * Matches standard 8-4-4-4-12 hexadecimal UUID strings stored by PostgreSQL,
 * including deterministic seed UUIDs (e.g. b0000001-0000-0000-0000-000000000001)
 * that fail Zod v4's strict RFC 4122 version/variant bit checks.
 */
export const PG_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function pgUuid(message = 'Invalid UUID') {
  return z.string().regex(PG_UUID_REGEX, message)
}
