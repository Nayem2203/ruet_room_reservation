'use client'

import React, { useEffect, useState, useMemo, useCallback } from 'react'
import {
  ShieldCheck,
  Search,
  Plus,
  CheckCircle2,
  AlertCircle,
  Users,
  UserCheck,
  XCircle,
  Ban,
} from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface ProfileOption {
  id: string
  full_name: string
  email_normalized: string
  user_category: string
  institutional_status: string
  student_or_staff_id?: string | null
  institutional_review_note?: string | null
  department_id: string | null
  department_name?: string | null
  department_code?: string | null
  departments?: { name: string; code: string } | null
}

interface DepartmentOption {
  id: string
  name: string
  code: string
}

interface FacilityUnitOption {
  id: string
  name: string
  unit_type: string
  department_id: string | null
}

interface RoleAssignmentRow {
  id: string
  user_id: string
  role_key: string
  scope_type: string
  scope_id: string | null
  valid_from: string
  created_at: string
  profiles?: {
    id: string
    full_name: string
    email_normalized: string
  } | null
}

const ROLE_OPTIONS = [
  {
    key: 'facility_admin',
    label: 'Facility Admin (DSW / Central Office / Security)',
    desc: 'Approves central bookings & central club registrations (DSW), or receives central venue oversight (Security Office)',
  },
  {
    key: 'approver',
    label: 'Venue Teacher Reviewer / Approver',
    desc: 'Approves Step 2 venue requests (Central Auditorium / Cafeteria In-Charge) after bank deposit receipt upload',
  },
  {
    key: 'department_admin',
    label: 'Department Admin',
    desc: 'Scoped strictly to one department: approves departmental bookings, club reviews, and room schedules',
  },
  {
    key: 'auditor',
    label: 'Auditor (Read-Only)',
    desc: 'Read-only access to audit trails & operational reports across all units',
  },
  {
    key: 'super_admin',
    label: 'Super Admin (Management Only)',
    desc: 'Manages governance, departments, rooms & roles across RUET — does NOT approve bookings or clubs',
  },
]

const GOVERNANCE_PRESETS = [
  {
    id: 'dsw',
    label: 'DSW Office Admin',
    roleKey: 'facility_admin',
    scopeMode: 'facility_unit' as const,
    unitId: 'c0000001-0000-0000-0000-000000000001',
    unitMatch: 'dsw',
  },
  {
    id: 'venue_teacher',
    label: 'Auditorium / Cafeteria Teacher',
    roleKey: 'approver',
    scopeMode: 'facility_unit' as const,
    unitId: 'c0000001-0000-0000-0000-000000000021',
    unitMatch: 'auditorium',
  },
  {
    id: 'security',
    label: 'Security Office Admin',
    roleKey: 'facility_admin',
    scopeMode: 'facility_unit' as const,
    unitId: 'c0000001-0000-0000-0000-000000000023',
    unitMatch: 'security',
  },
  {
    id: 'dept',
    label: 'Departmental Admin',
    roleKey: 'department_admin',
    scopeMode: 'department' as const,
    unitId: '',
    unitMatch: '',
  },
  {
    id: 'super',
    label: 'Super Admin (No Approval)',
    roleKey: 'super_admin',
    scopeMode: 'department' as const,
    unitId: '',
    unitMatch: '',
  },
] as const

export default function AdminUsersPage() {
  const { isSuperAdmin } = useAuth()
  const cachedVer = getCachedApiData<{ profiles: ProfileOption[] }>('/api/admin/verifications')
  const cachedRoles = getCachedApiData<{
    profiles: ProfileOption[]
    departments: DepartmentOption[]
    facilityUnits: FacilityUnitOption[]
    assignments: RoleAssignmentRow[]
  }>('/api/admin/roles')

  const [activeTab, setActiveTab] = useState<'verifications' | 'roles'>('verifications')
  const [loading, setLoading] = useState(() => !cachedVer)

  // Verifications tab state
  const [verProfiles, setVerProfiles] = useState<ProfileOption[]>(
    () => cachedVer?.profiles || []
  )
  const [verFilter, setVerFilter] = useState<'all' | 'pending' | 'unverified' | 'verified' | 'rejected'>('pending')
  const [verSearch, setVerSearch] = useState('')
  const [verNoteMap, setVerNoteMap] = useState<Record<string, string>>({})
  const [actingUserId, setActingUserId] = useState<string | null>(null)

  // Roles tab state (Super Admin only)
  const [profiles, setProfiles] = useState<ProfileOption[]>(() => cachedRoles?.profiles || [])
  const [departments, setDepartments] = useState<DepartmentOption[]>(
    () => cachedRoles?.departments || []
  )
  const [facilityUnits, setFacilityUnits] = useState<FacilityUnitOption[]>(
    () => cachedRoles?.facilityUnits || []
  )
  const [assignments, setAssignments] = useState<RoleAssignmentRow[]>(
    () => cachedRoles?.assignments || []
  )

  const [selectedUserId, setSelectedUserId] = useState('')
  const [selectedRole, setSelectedRole] = useState('department_admin')
  const [scopeMode, setScopeMode] = useState<'department' | 'facility_unit'>('department')
  const [selectedDeptId, setSelectedDeptId] = useState(
    () => cachedRoles?.departments?.[0]?.id || ''
  )
  const [selectedUnitId, setSelectedUnitId] = useState(
    () => cachedRoles?.facilityUnits?.[0]?.id || ''
  )
  const [submitting, setSubmitting] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')

  const loadData = useCallback(async () => {
    try {
      const verRes = await apiFetch<{ profiles: ProfileOption[] }>('/api/admin/verifications')
      setVerProfiles(verRes.profiles || [])

      if (isSuperAdmin) {
        const rolesRes = await apiFetch<{
          profiles: ProfileOption[]
          departments: DepartmentOption[]
          facilityUnits: FacilityUnitOption[]
          assignments: RoleAssignmentRow[]
        }>('/api/admin/roles')
        setProfiles(rolesRes.profiles || [])
        setDepartments(rolesRes.departments || [])
        setFacilityUnits(rolesRes.facilityUnits || [])
        setAssignments(rolesRes.assignments || [])
        if (rolesRes.departments?.length > 0) {
          setSelectedDeptId((prev) => prev || rolesRes.departments[0].id)
        }
        if (rolesRes.facilityUnits?.length > 0) {
          setSelectedUnitId((prev) => prev || rolesRes.facilityUnits[0].id)
        }
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to load user governance data.',
      })
    } finally {
      setLoading(false)
    }
  }, [isSuperAdmin])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadData()
    }, 0)
    return () => window.clearTimeout(t)
  }, [loadData])

  const handleVerificationDecision = async (
    userId: string,
    status: 'verified' | 'rejected' | 'suspended'
  ) => {
    setActingUserId(userId)
    setFeedback(null)
    try {
      await apiFetch(`/api/admin/verifications/${userId}`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          note: verNoteMap[userId]?.trim() || undefined,
        }),
      })
      setFeedback({
        type: 'success',
        message: `Profile institutional status updated to "${status}".`,
      })
      await loadData()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update verification status.',
      })
    } finally {
      setActingUserId(null)
    }
  }

  const applyGovernancePreset = (preset: (typeof GOVERNANCE_PRESETS)[number]) => {
    setSelectedRole(preset.roleKey)
    setScopeMode(preset.scopeMode)
    if (preset.scopeMode === 'facility_unit') {
      const matched =
        facilityUnits.find((u) => u.id === preset.unitId) ||
        facilityUnits.find((u) => u.name.toLowerCase().includes(preset.unitMatch))
      if (matched) {
        setSelectedUnitId(matched.id)
      }
    }
  }

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUserId) {
      setFeedback({ type: 'error', message: 'Please select a registered user.' })
      return
    }
    setSubmitting(true)
    setFeedback(null)
    try {
      const needsScope = ['department_admin', 'facility_admin', 'approver'].includes(selectedRole)
      await apiFetch('/api/admin/roles', {
        method: 'POST',
        body: JSON.stringify({
          userId: selectedUserId,
          roleKey: selectedRole,
          departmentId:
            needsScope && selectedRole !== 'facility_admin' && scopeMode === 'department'
              ? selectedDeptId || null
              : null,
          facilityUnitId:
            needsScope && (scopeMode === 'facility_unit' || selectedRole === 'facility_admin')
              ? selectedUnitId || null
              : null,
        }),
      })
      setFeedback({ type: 'success', message: 'Role and administrative access granted!' })
      setSelectedUserId('')
      await loadData()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to grant role assignment.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleRevokeRole = async (assignmentId: string, roleName: string) => {
    if (!confirm(`Are you sure you want to revoke this ${roleName} assignment?`)) return
    setRevokingId(assignmentId)
    setFeedback(null)
    try {
      await apiFetch(`/api/admin/roles?id=${encodeURIComponent(assignmentId)}`, {
        method: 'DELETE',
      })
      setFeedback({ type: 'success', message: 'Role assignment revoked.' })
      await loadData()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to revoke role assignment.',
      })
    } finally {
      setRevokingId(null)
    }
  }

  const getScopeDescription = useCallback((row: RoleAssignmentRow) => {
    if (row.scope_type === 'global' || !row.scope_id) {
      return 'Global / University-wide'
    }
    const unit = facilityUnits.find((u) => u.id === row.scope_id)
    if (unit) {
      const dept = departments.find((d) => d.id === unit.department_id)
      return dept ? `${dept.name} (${dept.code})` : unit.name
    }
    const dept = departments.find((d) => d.id === row.scope_id)
    if (dept) return `${dept.name} (${dept.code})`
    return `Scope ID: ${row.scope_id.slice(0, 8)}...`
  }, [facilityUnits, departments])

  const filteredVerProfiles = useMemo(() => {
    return verProfiles.filter((p) => {
      if (verFilter !== 'all' && p.institutional_status !== verFilter) return false
      if (verSearch.trim()) {
        const q = verSearch.toLowerCase()
        return (
          p.full_name.toLowerCase().includes(q) ||
          p.email_normalized.toLowerCase().includes(q) ||
          (p.student_or_staff_id || '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [verProfiles, verFilter, verSearch])

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      const matchesRole = roleFilter === 'all' || a.role_key === roleFilter
      const search = searchQuery.toLowerCase()
      const matchesSearch =
        !searchQuery ||
        (a.profiles?.full_name?.toLowerCase().includes(search) ?? false) ||
        (a.profiles?.email_normalized?.toLowerCase().includes(search) ?? false) ||
        getScopeDescription(a).toLowerCase().includes(search)
      return matchesRole && matchesSearch
    })
  }, [assignments, roleFilter, searchQuery, getScopeDescription])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white flex items-center">
            Users, verifications &amp; access control
            <ShieldCheck className="w-5 h-5 ml-2 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} />
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Verify RUET institutional identities and manage scoped administrative privileges
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('verifications')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center transition-colors ${
            activeTab === 'verifications'
              ? 'bg-[#1D4ED8] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <UserCheck className="w-4 h-4 mr-1.5" />
          Institutional Verifications ({verProfiles.filter((p) => p.institutional_status === 'pending').length} pending)
        </button>

        {isSuperAdmin && (
          <button
            onClick={() => setActiveTab('roles')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center transition-colors ${
              activeTab === 'roles'
                ? 'bg-[#1D4ED8] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="w-4 h-4 mr-1.5" /> Role Assignments ({assignments.length})
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs font-medium border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading user records...</div>
      ) : activeTab === 'verifications' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(['pending', 'unverified', 'verified', 'rejected', 'all'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setVerFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                    verFilter === st
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search name, email, roll ID..."
                value={verSearch}
                onChange={(e) => setVerSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
          </div>

          <div className="surface-card divide-y divide-[var(--border)]">
            {filteredVerProfiles.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No user profiles match this institutional verification filter.
              </div>
            ) : (
              filteredVerProfiles.map((p) => (
                <div
                  key={p.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {p.full_name}
                      </span>
                      <Badge
                        variant={
                          p.institutional_status === 'verified'
                            ? 'success'
                            : p.institutional_status === 'pending'
                            ? 'warning'
                            : p.institutional_status === 'rejected'
                            ? 'danger'
                            : 'neutral'
                        }
                      >
                        {p.institutional_status}
                      </Badge>
                      <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                        {p.user_category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {p.email_normalized}
                      {p.student_or_staff_id ? ` • Roll / Staff ID: ${p.student_or_staff_id}` : ''}
                      {p.department_name ? ` • Dept: ${p.department_name} (${p.department_code})` : ''}
                    </p>
                    {p.institutional_review_note && (
                      <p className="text-[11px] text-slate-400">
                        Previous note: {p.institutional_review_note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      placeholder="Optional verification note..."
                      value={verNoteMap[p.id] || ''}
                      onChange={(e) =>
                        setVerNoteMap((prev) => ({ ...prev, [p.id]: e.target.value }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs min-w-[180px]"
                    />
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={actingUserId === p.id}
                        onClick={() => handleVerificationDecision(p.id, 'verified')}
                        className="text-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Verify
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={actingUserId === p.id}
                        onClick={() => handleVerificationDecision(p.id, 'rejected')}
                        className="text-xs text-amber-700"
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        isLoading={actingUserId === p.id}
                        onClick={() => handleVerificationDecision(p.id, 'suspended')}
                        className="text-xs"
                      >
                        <Ban className="w-3.5 h-3.5 mr-1" /> Suspend
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        isSuperAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Grant Access Form */}
            <div className="lg:col-span-1 surface-card p-6 h-fit">
              <div className="flex items-center gap-2 mb-5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-400 flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Grant Access / Assign Role
                </h2>
              </div>

              <div className="mb-4">
                <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Quick RUET Role Presets
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {GOVERNANCE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyGovernancePreset(preset)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-[var(--border)] bg-[var(--surface-subtle)] hover:border-[#0F3A60] hover:text-[#0F3A60] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAssignRole} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    1. Select Registered User
                  </label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    required
                  >
                    <option value="">-- Choose User by Name or Email --</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name} ({p.email_normalized})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    2. Administrative Role
                  </label>
                  <select
                    value={selectedRole}
                    onChange={(e) => {
                      const val = e.target.value
                      setSelectedRole(val)
                      if (val === 'facility_admin') setScopeMode('facility_unit')
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {ROLE_OPTIONS.find((r) => r.key === selectedRole)?.desc}
                  </p>
                </div>

                {['department_admin', 'facility_admin', 'approver'].includes(selectedRole) && (
                  <div className="space-y-3">
                    {selectedRole !== 'facility_admin' && (
                      <div className="flex gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setScopeMode('department')}
                          className={`flex-1 py-1.5 rounded-lg font-semibold border ${
                            scopeMode === 'department'
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          By Department
                        </button>
                        <button
                          type="button"
                          onClick={() => setScopeMode('facility_unit')}
                          className={`flex-1 py-1.5 rounded-lg font-semibold border ${
                            scopeMode === 'facility_unit'
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          By Facility Unit
                        </button>
                      </div>
                    )}

                    {scopeMode === 'department' && selectedRole !== 'facility_admin' ? (
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          3. Target RUET Department
                        </label>
                        <select
                          value={selectedDeptId}
                          onChange={(e) => setSelectedDeptId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          required
                        >
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name} ({d.code})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          3. Target Facility Unit (e.g., Central Auditorium, DSW, Dept)
                        </label>
                        <select
                          value={selectedUnitId}
                          onChange={(e) => setSelectedUnitId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        >
                          {facilityUnits.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} ({u.unit_type})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={submitting || !selectedUserId}
                  className="w-full mt-2 font-semibold text-xs"
                >
                  {submitting ? 'Granting Access...' : 'Confirm & Grant Role'}
                </Button>
              </form>
            </div>

            {/* Role Assignments Table */}
            <div className="lg:col-span-2 surface-card p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center">
                    Active Role Assignments
                    <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-400">
                      {filteredAssignments.length}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500">Scoped PostgreSQL RBAC authorization matrix</p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search name, email, dept..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44 sm:w-52"
                    />
                  </div>
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="all">All Roles</option>
                    <option value="department_admin">Dept Admin</option>
                    <option value="facility_admin">Facility Admin</option>
                    <option value="approver">Approver</option>
                    <option value="auditor">Auditor</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
              </div>

              {filteredAssignments.length === 0 ? (
                <div className="py-16 text-center text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p className="text-xs font-semibold">
                    No active role assignments matched your criteria
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-slate-500 text-xs">
                        <th className="pb-3 font-semibold">User</th>
                        <th className="pb-3 font-semibold">Assigned Role</th>
                        <th className="pb-3 font-semibold">Department / Scope</th>
                        <th className="pb-3 font-semibold">Active Since</th>
                        <th className="pb-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {filteredAssignments.map((row) => {
                        const isSuper = row.role_key === 'super_admin'
                        return (
                          <tr key={row.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                            <td className="py-3 pr-3">
                              <p className="font-bold text-slate-900 dark:text-white">
                                {row.profiles?.full_name || 'RUET User'}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {row.profiles?.email_normalized}
                              </p>
                            </td>
                            <td className="py-3 pr-3">
                              <Badge variant={isSuper ? 'warning' : 'info'}>
                                {row.role_key.replace('_', ' ')}
                              </Badge>
                            </td>
                            <td className="py-3 pr-3 text-slate-700 dark:text-slate-300 font-medium">
                              {getScopeDescription(row)}
                            </td>
                            <td className="py-3 pr-3 text-slate-500 text-[11px]">
                              {new Date(row.valid_from).toLocaleDateString()}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                onClick={() => handleRevokeRole(row.id, row.role_key)}
                                disabled={revokingId === row.id}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50"
                              >
                                {revokingId === row.id ? 'Revoking...' : 'Revoke'}
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  )
}
