import type React from 'react'
import {
  LayoutDashboard,
  DoorOpen,
  CalendarCheck,
  Users,
  Building,
  BarChart3,
  History,
  GitBranch,
  FileText,
  Settings,
  ShieldCheck,
} from 'lucide-react'

export const SECURITY_OFFICE_UNIT_ID = 'c0000001-0000-0000-0000-000000000023'

export interface AdminNavItem {
  name: string
  href: string
  icon: React.ElementType
  superAdminOnly?: boolean
  reportAccess?: boolean
  reviewAccess?: boolean
  auditAccess?: boolean
  manageAccess?: boolean
}

export interface RoleDashboardFlags {
  isSuperAdmin: boolean
  isAuditor: boolean
  canManage: boolean
  canViewReports: boolean
  canReviewOrgs: boolean
  scopedUnitCount: number
  isSecurityOfficeOnly?: boolean
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { name: 'Overview & departments', href: '/admin', icon: LayoutDashboard },
  { name: 'Rooms & catalog', href: '/admin/rooms', icon: DoorOpen, manageAccess: true },
  { name: 'Workflows', href: '/admin/workflows', icon: GitBranch, manageAccess: true },
  { name: 'Templates', href: '/admin/templates', icon: FileText, manageAccess: true },
  { name: 'Approvals queue', href: '/admin/approvals', icon: CalendarCheck, manageAccess: true },
  { name: 'Users & verifications', href: '/admin/users', icon: Users, manageAccess: true },
  { name: 'Club reviews', href: '/admin/organizations/review', icon: Building, reviewAccess: true },
  { name: 'Reports', href: '/admin/reports', icon: BarChart3, reportAccess: true },
  { name: 'Audit logs', href: '/admin/audit-logs', icon: History, auditAccess: true },
  { name: 'System settings', href: '/admin/settings', icon: Settings, superAdminOnly: true },
]

export function getAccessibleAdminNav(flags: RoleDashboardFlags): AdminNavItem[] {
  if (flags.isSecurityOfficeOnly) {
    return [{ name: 'Security requisitions', href: '/admin', icon: ShieldCheck }]
  }
  return ADMIN_NAV_ITEMS.filter((item) => {
    if (item.superAdminOnly && !flags.isSuperAdmin) return false
    if (item.auditAccess && !flags.isSuperAdmin && !flags.isAuditor) return false
    if (item.reportAccess && !flags.canViewReports) return false
    if (item.reviewAccess && !flags.canReviewOrgs) return false
    if (item.manageAccess && !flags.canManage && !flags.isSuperAdmin) return false
    return true
  }).map((item) => (!flags.isSuperAdmin && item.href === '/admin' ? { ...item, name: 'Overview' } : item))
}

export function getRoleScopeSummary(flags: RoleDashboardFlags): string {
  if (flags.isSecurityOfficeOnly) return 'RUET Security Office (Requisitions)'
  if (flags.isSuperAdmin) return 'Global scope (Super Admin)'
  if (flags.canManage) {
    return `Unit scope (${flags.scopedUnitCount} assigned unit${flags.scopedUnitCount === 1 ? '' : 's'})`
  }
  if (flags.isAuditor) return 'Global read-only (Auditor)'
  return 'Department review scope'
}
