import { query, queryOne } from '@/backend/db/pool'
import { AppError } from '@/backend/errors/app-error'
import type { Database } from '@/shared/types/database.types'

export type RoleKey = Database['public']['Tables']['role_assignments']['Row']['role_key']
export type ScopeType = Database['public']['Tables']['role_assignments']['Row']['scope_type']

export interface ActiveRoleAssignment {
  id: string
  role_key: RoleKey
  scope_type: ScopeType
  scope_id: string | null
  valid_from: string
  valid_until: string | null
}

/**
 * Returns all currently active (unrevoked, within validity dates) role assignments for a user.
 */
export async function getUserActiveRoles(userId: string): Promise<ActiveRoleAssignment[]> {
  const { rows } = await query<ActiveRoleAssignment>(
    `SELECT id, role_key, scope_type, scope_id, valid_from, valid_until
     FROM public.role_assignments
     WHERE user_id = $1
       AND revoked_at IS NULL
       AND valid_from <= NOW()
       AND (valid_until IS NULL OR valid_until > NOW())`,
    [userId]
  )
  return rows
}

/**
 * Checks whether a given user holds an active super_admin role assignment.
 */
export async function isSuperAdmin(userId: string): Promise<boolean> {
  const row = await queryOne<{ id: string }>(
    `SELECT id FROM public.role_assignments
     WHERE user_id = $1
       AND role_key = 'super_admin'
       AND revoked_at IS NULL
       AND valid_from <= NOW()
       AND (valid_until IS NULL OR valid_until > NOW())
     LIMIT 1`,
    [userId]
  )
  return Boolean(row)
}

/**
 * Returns facility_unit IDs a user has scoped admin/approver authority over.
 */
export async function getScopedUnitIds(userId: string, roleKeys?: RoleKey[]): Promise<string[]> {
  const roles = await getUserActiveRoles(userId)
  const targetRoles = roleKeys ?? ['department_admin', 'facility_admin', 'approver']
  const ids = new Set<string>()
  for (const r of roles) {
    if (r.scope_type === 'facility_unit' && r.scope_id && targetRoles.includes(r.role_key)) {
      ids.add(r.scope_id)
    }
  }
  return Array.from(ids)
}

/**
 * Checks whether a user holds a valid role within an explicit scope.
 * Super admins bypass all scope restrictions.
 */
export async function hasScopedRole(
  userId: string,
  roleKey: RoleKey,
  scopeType: ScopeType = 'global',
  scopeId?: string | null
): Promise<boolean> {
  if (await isSuperAdmin(userId)) {
    return true
  }

  const row = await queryOne<{ id: string }>(
    `SELECT id FROM public.role_assignments
     WHERE user_id = $1
       AND role_key = $2
       AND scope_type = $3
       AND ($4::uuid IS NULL OR scope_id IS NULL OR scope_id = $4::uuid)
       AND revoked_at IS NULL
       AND valid_from <= NOW()
       AND (valid_until IS NULL OR valid_until > NOW())
     LIMIT 1`,
    [userId, roleKey, scopeType, scopeId ?? null]
  )

  return Boolean(row)
}

/**
 * Asserts that a user has a required role; throws AppError.forbidden if unauthorized.
 */
export async function requireScopedRole(
  userId: string,
  roleKey: RoleKey,
  scopeType: ScopeType = 'global',
  scopeId?: string | null,
  customMessage?: string
): Promise<void> {
  const allowed = await hasScopedRole(userId, roleKey, scopeType, scopeId)
  if (!allowed) {
    throw AppError.forbidden(
      customMessage || `Access denied: requires ${roleKey} role within ${scopeType} scope`,
      'AUTHORITY_SCOPE_DENIED'
    )
  }
}

export async function canManageRoom(userId: string, ownerUnitId: string): Promise<boolean> {
  if (await isSuperAdmin(userId)) return true
  const dept = await hasScopedRole(userId, 'department_admin', 'facility_unit', ownerUnitId)
  if (dept) return true
  return hasScopedRole(userId, 'facility_admin', 'facility_unit', ownerUnitId)
}

export async function canApproveRoom(userId: string, ownerUnitId: string): Promise<boolean> {
  if (await canManageRoom(userId, ownerUnitId)) return true
  return hasScopedRole(userId, 'approver', 'facility_unit', ownerUnitId)
}

const DSW_FACILITY_UNIT_ID = 'c0000001-0000-0000-0000-000000000001'

/**
 * Checks whether a user holds an explicit scoped role WITHOUT any super_admin bypass.
 */
export async function hasExplicitScopedRole(
  userId: string,
  roleKey: RoleKey,
  scopeType: ScopeType,
  scopeId?: string | null
): Promise<boolean> {
  const row = await queryOne<{ id: string }>(
    `SELECT id FROM public.role_assignments
     WHERE user_id = $1
       AND role_key = $2
       AND scope_type = $3
       AND ($4::uuid IS NULL OR scope_id = $4::uuid)
       AND revoked_at IS NULL
       AND valid_from <= NOW()
       AND (valid_until IS NULL OR valid_until > NOW())
     LIMIT 1`,
    [userId, roleKey, scopeType, scopeId ?? null]
  )
  return Boolean(row)
}

export async function canReviewOrganization(
  userId: string,
  authorityUnitId: string | null,
  departmentId?: string | null
): Promise<boolean> {
  // Separation of duties: Super Admins manage the platform and do NOT approve club registrations.
  if (authorityUnitId) {
    if (
      (await hasExplicitScopedRole(userId, 'facility_admin', 'facility_unit', authorityUnitId)) ||
      (await hasExplicitScopedRole(userId, 'department_admin', 'facility_unit', authorityUnitId)) ||
      (await hasExplicitScopedRole(userId, 'approver', 'facility_unit', authorityUnitId))
    ) {
      return true
    }
    return false
  }

  if (departmentId) {
    const deptUnit = await queryOne<{ id: string }>(
      `SELECT id FROM public.facility_units WHERE department_id = $1 AND unit_type = 'department' LIMIT 1`,
      [departmentId]
    )
    if (deptUnit) {
      return (
        (await hasExplicitScopedRole(userId, 'department_admin', 'facility_unit', deptUnit.id)) ||
        (await hasExplicitScopedRole(userId, 'approver', 'facility_unit', deptUnit.id))
      )
    }
    return false
  }

  // Legacy central clubs with null authorityUnitId are reviewed strictly by DSW Office Admin
  return (
    (await hasExplicitScopedRole(userId, 'facility_admin', 'facility_unit', DSW_FACILITY_UNIT_ID)) ||
    (await hasExplicitScopedRole(userId, 'approver', 'facility_unit', DSW_FACILITY_UNIT_ID))
  )
}

export async function canManageOrganizationMembers(
  userId: string,
  organizationId: string
): Promise<boolean> {
  if (await isSuperAdmin(userId)) return true
  if (await hasScopedRole(userId, 'organization_admin', 'organization', organizationId)) {
    return true
  }
  const membership = await queryOne<{ id: string }>(
    `SELECT id FROM public.organization_memberships
     WHERE organization_id = $1
       AND user_id = $2
       AND membership_status = 'active'
       AND organization_role = 'organization_admin'
       AND (valid_until IS NULL OR valid_until > NOW())
     LIMIT 1`,
    [organizationId, userId]
  )
  return Boolean(membership)
}

export async function verifyOrganizationBookingEligibility(
  userId: string,
  organizationId: string
): Promise<{
  organizationId: string
  organizationName: string
  organizationSlug: string
  organizationRole: string
}> {
  const org = await queryOne<{
    id: string
    name: string
    slug: string
    verification_status: string
  }>(
    `SELECT id, name, slug, verification_status
     FROM public.organizations
     WHERE id = $1
     LIMIT 1`,
    [organizationId]
  )

  if (!org) {
    throw AppError.notFound('Organization not found')
  }
  if (org.verification_status !== 'verified') {
    throw AppError.forbidden(
      'This organization is not verified or is currently suspended.',
      'ORGANIZATION_NOT_VERIFIED'
    )
  }

  const membership = await queryOne<{
    id: string
    membership_status: string
    organization_role: string
    can_apply_for_bookings: boolean
    valid_until: string | null
  }>(
    `SELECT id, membership_status, organization_role, can_apply_for_bookings, valid_until
     FROM public.organization_memberships
     WHERE organization_id = $1 AND user_id = $2 AND membership_status = 'active'
     LIMIT 1`,
    [organizationId, userId]
  )

  if (!membership) {
    throw AppError.forbidden(
      'You do not have an active membership in this organization.',
      'MEMBERSHIP_NOT_ACTIVE'
    )
  }

  if (!membership.can_apply_for_bookings) {
    throw AppError.forbidden(
      'You are not authorized to submit bookings for this organization. Ask an organization admin to grant booking permission.',
      'BOOKING_PERMISSION_REQUIRED'
    )
  }

  if (membership.valid_until && new Date(membership.valid_until).getTime() <= Date.now()) {
    throw AppError.forbidden(
      'Your booking representative permission for this organization has expired.',
      'BOOKING_PERMISSION_REQUIRED'
    )
  }

  return {
    organizationId: org.id,
    organizationName: org.name,
    organizationSlug: org.slug,
    organizationRole: membership.organization_role,
  }
}
