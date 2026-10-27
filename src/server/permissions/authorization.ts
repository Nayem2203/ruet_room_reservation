import { createClient } from '@/lib/supabase/server'
import { AppError } from '@/server/errors/app-error'
import type { Database } from '@/types/database.types'

type RoleKey = Database['public']['Tables']['role_assignments']['Row']['role_key']
type ScopeType = Database['public']['Tables']['role_assignments']['Row']['scope_type']

/**
 * Checks whether a given user holds an active super_admin role assignment.
 */
export async function isSuperAdmin(userId: string): Promise<boolean> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('role_assignments')
    .select('id')
    .eq('user_id', userId)
    .eq('role_key', 'super_admin')
    .is('revoked_at', null)
    .limit(1)

  if (error || !data || data.length === 0) {
    return false
  }

  return true
}

/**
 * Checks whether a user holds a valid role within an explicit scope.
 * Super admins bypass all scope restrictions.
 */
export async function hasScopedRole(
  userId: string,
  roleKey: RoleKey,
  scopeType: ScopeType = 'global',
  scopeId?: string
): Promise<boolean> {
  // 1. Super admin has universal access
  if (await isSuperAdmin(userId)) {
    return true
  }

  // 2. Check explicit role assignment
  const supabase = await createClient()
  let query = supabase
    .from('role_assignments')
    .select('id')
    .eq('user_id', userId)
    .eq('role_key', roleKey)
    .eq('scope_type', scopeType)
    .is('revoked_at', null)

  if (scopeId) {
    query = query.eq('scope_id', scopeId)
  }

  const { data, error } = await query.limit(1)

  if (error || !data || data.length === 0) {
    return false
  }

  return true
}

/**
 * Asserts that a user has a required role; throws AppError.forbidden if unauthorized.
 */
export async function requireScopedRole(
  userId: string,
  roleKey: RoleKey,
  scopeType: ScopeType = 'global',
  scopeId?: string,
  customMessage?: string
): Promise<void> {
  const allowed = await hasScopedRole(userId, roleKey, scopeType, scopeId)

  if (!allowed) {
    throw AppError.forbidden(
      customMessage || `Access denied: requires ${roleKey} role within ${scopeType} scope`
    )
  }
}
