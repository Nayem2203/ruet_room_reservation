'use client'

import React, { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import {
  ShieldCheck,
  Building2,
  Users,
  CheckCircle2,
  AlertCircle,
  Plus,
  DoorOpen,
  CalendarCheck,
  Search,
  UserCheck,
  ExternalLink,
  Filter,
  Clock,
  ArrowRight,
} from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'
import { StatusBadge } from '@/frontend/components/ui/StatusBadge'
import { SecurityOfficeView } from '@/frontend/dashboards/SecurityOfficeView'
import { SECURITY_OFFICE_UNIT_ID } from '@/frontend/dashboards/role-navigation'
import { formatCampusDateTime, type RequestStatus } from '@/shared/booking/utils'

interface DepartmentItem {
  id: string
  faculty_id: string
  name: string
  code: string
  is_active: boolean
  needs_admin_review: boolean
  official_website_url?: string | null
  source_url?: string | null
  faculty_name?: string
  faculty_code?: string
}

interface FacultyItem {
  id: string
  name: string
  code: string
}

interface FacilityUnitItem {
  id: string
  name: string
  unit_type: string
  department_id: string | null
}

interface RoomItem {
  id: string
  owner_unit_id: string
  name: string
  room_code: string
}

interface ProfileItem {
  id: string
  full_name: string
  email_normalized: string
  user_category: string
  institutional_status: string
  student_or_staff_id?: string | null
}

interface AssignmentItem {
  id: string
  user_id: string
  role_key: string
  scope_type: string
  scope_id: string | null
  valid_from: string
  profiles?: {
    id: string
    full_name: string
    email_normalized: string
  } | null
}

interface BookingStats {
  bookedCount: number
  inProcessCount: number
  pendingRequestsCount: number
}

interface PendingRequestItem {
  id: string
  request_code: string
  event_title: string
  status: RequestStatus
  start_at: string
  payment_status?: string
  applicant_contact_snapshot?: { full_name?: string } | null
  room_name: string
  room_code: string
}

const FACULTY_CODES = ['ALL', 'FECE', 'FCE', 'FME', 'FASH']

export default function AdminOverviewPage() {
  const { isSuperAdmin, roles, scopedUnitIds, isLoaded } = useAuth()
  const isSecurityOfficeOnly =
    isLoaded &&
    !isSuperAdmin &&
    !roles.includes('auditor') &&
    scopedUnitIds.length > 0 &&
    scopedUnitIds.every((id) => id === SECURITY_OFFICE_UNIT_ID)
  const cachedDept = getCachedApiData<{
    departments: DepartmentItem[]
    faculties: FacultyItem[]
    facilityUnits: FacilityUnitItem[]
    rooms: RoomItem[]
    assignments: AssignmentItem[]
    bookingStats?: BookingStats
    pendingRequests?: PendingRequestItem[]
  }>('/api/admin/departments')
  const cachedRoles = getCachedApiData<{ profiles: ProfileItem[] }>('/api/admin/roles')

  const [loading, setLoading] = useState(() => !cachedDept)
  const [departments, setDepartments] = useState<DepartmentItem[]>(
    () => cachedDept?.departments || []
  )
  const [faculties, setFaculties] = useState<FacultyItem[]>(
    () => cachedDept?.faculties || []
  )
  const [facilityUnits, setFacilityUnits] = useState<FacilityUnitItem[]>(
    () => cachedDept?.facilityUnits || []
  )
  const [rooms, setRooms] = useState<RoomItem[]>(() => cachedDept?.rooms || [])
  const [profiles, setProfiles] = useState<ProfileItem[]>(
    () => cachedRoles?.profiles || []
  )
  const [assignments, setAssignments] = useState<AssignmentItem[]>(
    () => cachedDept?.assignments || []
  )
  const [bookingStats, setBookingStats] = useState<BookingStats>(
    () => cachedDept?.bookingStats || { bookedCount: 0, inProcessCount: 0, pendingRequestsCount: 0 }
  )
  const [pendingRequests, setPendingRequests] = useState<PendingRequestItem[]>(
    () => cachedDept?.pendingRequests || []
  )

  // Filter & Search State
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFaculty, setSelectedFaculty] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'all' | 'appointed' | 'vacant'>('all')

  // Appoint Modal state
  const [appointModalOpen, setAppointModalOpen] = useState(false)
  const [targetDept, setTargetDept] = useState<DepartmentItem | null>(null)
  const [selectedUserId, setSelectedUserId] = useState('')

  // Create Department Modal state
  const [createDeptOpen, setCreateDeptOpen] = useState(false)
  const [newDeptFacultyId, setNewDeptFacultyId] = useState('')
  const [newDeptName, setNewDeptName] = useState('')
  const [newDeptCode, setNewDeptCode] = useState('')
  const [newDeptUrl, setNewDeptUrl] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [reviewingId, setReviewingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const loadData = async () => {
    try {
      const deptData = await apiFetch<{
        departments: DepartmentItem[]
        faculties: FacultyItem[]
        facilityUnits: FacilityUnitItem[]
        rooms: RoomItem[]
        assignments: AssignmentItem[]
        bookingStats?: BookingStats
        pendingRequests?: PendingRequestItem[]
      }>('/api/admin/departments')

      setDepartments(deptData.departments || [])
      setFaculties(deptData.faculties || [])
      setFacilityUnits(deptData.facilityUnits || [])
      setRooms(deptData.rooms || [])
      setAssignments(deptData.assignments || [])
      if (deptData.bookingStats) setBookingStats(deptData.bookingStats)
      setPendingRequests(deptData.pendingRequests || [])
      if (!newDeptFacultyId && deptData.faculties?.length > 0) {
        setNewDeptFacultyId(deptData.faculties[0].id)
      }

      if (isSuperAdmin) {
        try {
          const rolesData = await apiFetch<{ profiles: ProfileItem[] }>('/api/admin/roles')
          setProfiles(rolesData.profiles || [])
        } catch {
          setProfiles([])
        }
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to load department governance data.',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isLoaded || isSecurityOfficeOnly) return
    const t = window.setTimeout(() => {
      void loadData()
    }, 0)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSuperAdmin, isSecurityOfficeOnly])

  const departmentRows = useMemo(() => {
    return departments.map((dept) => {
      const unit = facilityUnits.find(
        (u) => u.department_id === dept.id && u.unit_type === 'department'
      )
      const deptRooms = unit ? rooms.filter((r) => r.owner_unit_id === unit.id) : []
      const adminAssignment = assignments.find(
        (a) => a.scope_id === unit?.id || a.scope_id === dept.id
      )

      return {
        department: dept,
        unit,
        roomCount: deptRooms.length,
        adminAssignment,
        facultyCode: dept.faculty_code || 'OTHER',
      }
    })
  }, [departments, facilityUnits, rooms, assignments])

  const filteredRows = useMemo(() => {
    return departmentRows.filter((r) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim()
        const matchName = r.department.name.toLowerCase().includes(q)
        const matchCode = r.department.code.toLowerCase().includes(q)
        const matchAdmin = r.adminAssignment?.profiles?.full_name?.toLowerCase().includes(q) ?? false
        const matchEmail =
          r.adminAssignment?.profiles?.email_normalized?.toLowerCase().includes(q) ?? false
        if (!matchName && !matchCode && !matchAdmin && !matchEmail) return false
      }
      if (selectedFaculty !== 'ALL' && r.facultyCode !== selectedFaculty) return false
      if (statusFilter === 'appointed' && !r.adminAssignment) return false
      if (statusFilter === 'vacant' && r.adminAssignment) return false
      return true
    })
  }, [departmentRows, searchQuery, selectedFaculty, statusFilter])

  const totalDepts = departments.length
  const appointedCount = departmentRows.filter((r) => r.adminAssignment).length
  const vacantCount = totalDepts - appointedCount
  const totalRooms = rooms.length
  const percentAssigned = totalDepts > 0 ? Math.round((appointedCount / totalDepts) * 100) : 0

  const openAppointModal = (dept: DepartmentItem) => {
    setTargetDept(dept)
    setSelectedUserId('')
    setFeedback(null)
    setAppointModalOpen(true)
  }

  const handleGrantDepartmentAdmin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!targetDept || !selectedUserId) {
      setFeedback({ type: 'error', message: 'Please select a registered user to appoint.' })
      return
    }

    setSubmitting(true)
    setFeedback(null)

    try {
      await apiFetch('/api/admin/roles', {
        method: 'POST',
        body: JSON.stringify({
          userId: selectedUserId,
          roleKey: 'department_admin',
          departmentId: targetDept.id,
          replaceExistingUnitAdmin: true,
        }),
      })

      setFeedback({
        type: 'success',
        message: `Successfully appointed Department Admin for ${targetDept.name} (${targetDept.code})!`,
      })
      setAppointModalOpen(false)
      await loadData()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to appoint Department Admin.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleRevoke = async (assignmentId: string, deptName: string) => {
    if (!confirm(`Are you sure you want to remove the Department Admin for ${deptName}?`)) return

    setRevokingId(assignmentId)
    setFeedback(null)

    try {
      await apiFetch(`/api/admin/roles?id=${encodeURIComponent(assignmentId)}`, {
        method: 'DELETE',
      })
      setFeedback({ type: 'success', message: `Department Admin access removed for ${deptName}.` })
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

  const handleConfirmReview = async (dept: DepartmentItem) => {
    setReviewingId(dept.id)
    setFeedback(null)
    try {
      await apiFetch(`/api/admin/departments/${dept.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ needsAdminReview: false }),
      })
      setFeedback({
        type: 'success',
        message: `Confirmed official RUET metadata for ${dept.name} (${dept.code}).`,
      })
      await loadData()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update department review status.',
      })
    } finally {
      setReviewingId(null)
    }
  }

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setFeedback(null)
    try {
      await apiFetch('/api/admin/departments', {
        method: 'POST',
        body: JSON.stringify({
          facultyId: newDeptFacultyId,
          name: newDeptName.trim(),
          code: newDeptCode.trim().toUpperCase(),
          officialWebsiteUrl: newDeptUrl.trim() || null,
        }),
      })
      setFeedback({
        type: 'success',
        message: `Department ${newDeptName.trim()} (${newDeptCode.trim().toUpperCase()}) created with its facility unit.`,
      })
      setCreateDeptOpen(false)
      setNewDeptName('')
      setNewDeptCode('')
      setNewDeptUrl('')
      await loadData()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to create department.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (isSecurityOfficeOnly) {
    return <SecurityOfficeView />
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-[var(--surface-subtle)] rounded-lg border border-[var(--border)]"
            />
          ))}
        </div>
        <div className="h-80 bg-[var(--surface-subtle)] rounded-lg border border-[var(--border)]" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-slate-800/80">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            {isSuperAdmin ? 'RUET Super Administrator Control Center' : 'Department & Facility Overview'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {isSuperAdmin ? 'Departments & governance overview' : 'Overview'}
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {isSuperAdmin
              ? "Oversee RUET's academic departments, review seeded records, and appoint departmental administrators."
              : facilityUnits[0]?.name
                ? `${facilityUnits[0].name} — Rooms, bookings, and pending requests at a glance.`
                : 'Your assigned rooms, bookings, and pending requests at a glance.'}
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <Button
              variant="primary"
              size="sm"
              className="text-xs"
              onClick={() => setCreateDeptOpen(true)}
            >
              <Plus className="w-3.5 h-3.5 mr-1" /> New Department
            </Button>
          )}
          <Link href="/admin/rooms">
            <Button variant="outline" size="sm" className="text-xs bg-white dark:bg-slate-900">
              <DoorOpen className="w-3.5 h-3.5 mr-1 text-blue-600" /> {isSuperAdmin ? 'Campus Rooms' : 'Department Rooms'}
            </Button>
          </Link>
          <Link href="/admin/approvals">
            <Button variant="outline" size="sm" className="text-xs bg-white dark:bg-slate-900">
              <CalendarCheck className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Approvals Queue
            </Button>
          </Link>
          <Link href="/admin/users">
            <Button variant="outline" size="sm" className="text-xs bg-white dark:bg-slate-900">
              <Users className="w-3.5 h-3.5 mr-1 text-indigo-600" /> {isSuperAdmin ? 'Verifications & Roles' : 'Department Verifications'}
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Stat Cards */}
      {isSuperAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                RUET departments
              </span>
              <div className="w-8 h-8 rounded-lg bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] flex items-center justify-center">
                <Building2 className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline space-x-2">
              <span className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
                {totalDepts}
              </span>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                across {faculties.length || 4} faculties
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {departments.filter((d) => d.needs_admin_review).length} pending admin review
            </p>
          </div>

          <div className="surface-card p-5 border-[var(--success-border)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--success)]">
                Appointed admins
              </span>
              <div className="w-8 h-8 rounded-lg bg-[var(--success-bg)] text-[var(--success)] flex items-center justify-center">
                <UserCheck className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline space-x-2">
              <span className="text-2xl sm:text-3xl font-semibold text-[var(--success)] tabular-nums">
                {appointedCount}
              </span>
              <span className="text-xs font-medium text-slate-500 tabular-nums">/ {totalDepts} filled</span>
            </div>
            <div className="mt-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-[var(--success)] h-1.5 rounded-full transition-[width] duration-300"
                style={{ width: `${percentAssigned}%` }}
              />
            </div>
          </div>

          <div
            onClick={() => setStatusFilter(statusFilter === 'vacant' ? 'all' : 'vacant')}
            className={`surface-card p-5 cursor-pointer transition-colors ${
              statusFilter === 'vacant'
                ? 'border-[var(--warning)] bg-[var(--warning-bg)]'
                : 'hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--warning)]">
                Vacancies (no admin)
              </span>
              <div className="w-8 h-8 rounded-lg bg-[var(--warning-bg)] text-[var(--warning)] flex items-center justify-center">
                <AlertCircle className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline space-x-2">
              <span className="text-2xl sm:text-3xl font-semibold text-[var(--warning)] tabular-nums">
                {vacantCount}
              </span>
              <span className="text-xs font-medium text-[var(--warning)]">needs appointment</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Click to filter vacant departments</p>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Campus rooms
              </span>
              <div className="w-8 h-8 rounded-lg bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] flex items-center justify-center">
                <DoorOpen className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline space-x-2">
              <span className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
                {totalRooms}
              </span>
              <span className="text-xs font-medium text-slate-500">active rooms</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Assigned to academic &amp; central units</p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link href="/admin/rooms" className="surface-card surface-card-interactive p-5 block">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Rooms
                </span>
                <div className="w-8 h-8 rounded-lg bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] flex items-center justify-center">
                  <DoorOpen className="w-4 h-4" strokeWidth={1.75} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline space-x-2">
                <span className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
                  {totalRooms}
                </span>
                <span className="text-xs font-medium text-slate-500">active rooms</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">Click to manage rooms &amp; rules</p>
            </Link>

            <Link href="/admin/reports" className="surface-card surface-card-interactive p-5 block border-[var(--success-border)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--success)]">
                  Booked (Upcoming)
                </span>
                <div className="w-8 h-8 rounded-lg bg-[var(--success-bg)] text-[var(--success)] flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline space-x-2">
                <span className="text-2xl sm:text-3xl font-semibold text-[var(--success)] tabular-nums">
                  {bookingStats.bookedCount}
                </span>
                <span className="text-xs font-medium text-slate-500">confirmed</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">Approved upcoming schedules</p>
            </Link>

            <Link href="/admin/approvals" className="surface-card surface-card-interactive p-5 block">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  In Process
                </span>
                <div className="w-8 h-8 rounded-lg bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] flex items-center justify-center">
                  <Clock className="w-4 h-4" strokeWidth={1.75} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline space-x-2">
                <span className="text-2xl sm:text-3xl font-semibold text-[#0F3A60] dark:text-[#60A5FA] tabular-nums">
                  {bookingStats.inProcessCount}
                </span>
                <span className="text-xs font-medium text-slate-500">active applications</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">Submitted, in review, or edits</p>
            </Link>

            <Link
              href="/admin/approvals"
              className={`surface-card surface-card-interactive p-5 block ${
                bookingStats.pendingRequestsCount > 0 ? 'border-[var(--warning)] bg-[var(--warning-bg)]/40' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-medium ${
                    bookingStats.pendingRequestsCount > 0 ? 'text-[var(--warning)]' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Pending Booking Requests
                </span>
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    bookingStats.pendingRequestsCount > 0
                      ? 'bg-[var(--warning-bg)] text-[var(--warning)]'
                      : 'bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA]'
                  }`}
                >
                  <CalendarCheck className="w-4 h-4" strokeWidth={1.75} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline space-x-2">
                <span
                  className={`text-2xl sm:text-3xl font-semibold tabular-nums ${
                    bookingStats.pendingRequestsCount > 0 ? 'text-[var(--warning)]' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {bookingStats.pendingRequestsCount}
                </span>
                <span className="text-xs font-medium text-slate-500">awaiting action</span>
              </div>
              <p className="text-xs font-medium text-[#0F3A60] dark:text-[#60A5FA] mt-1 inline-flex items-center gap-1">
                <span>Click to open Approvals Queue</span>
                <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
              </p>
            </Link>
          </div>

          {/* Incoming Booking Requests Quick Panel */}
          <div className="surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} />
                  <span>Incoming Booking Requests</span>
                  <Badge variant={pendingRequests.length > 0 ? 'warning' : 'neutral'}>
                    {bookingStats.pendingRequestsCount}
                  </Badge>
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Click any request to inspect it or open the Approvals Queue.
                </p>
              </div>
              <Link href="/admin/approvals">
                <Button variant="primary" size="sm" className="text-xs">
                  Open Approvals Queue <ArrowRight className="w-3.5 h-3.5 ml-1" strokeWidth={1.75} />
                </Button>
              </Link>
            </div>

            {pendingRequests.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No incoming booking requests awaiting review right now.{' '}
                <Link href="/admin/approvals" className="font-semibold text-[#0F3A60] dark:text-[#60A5FA] hover:underline">
                  View Approvals Queue
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {pendingRequests.map((reqItem) => (
                  <Link
                    key={reqItem.id}
                    href={`/requests/${reqItem.id}`}
                    className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {reqItem.event_title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {reqItem.room_name} ({reqItem.room_code}) ·{' '}
                        {reqItem.applicant_contact_snapshot?.full_name || 'Applicant'} ·{' '}
                        {formatCampusDateTime(reqItem.start_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={reqItem.status} />
                      {reqItem.payment_status === 'pending_upload' && (
                        <Badge variant="neutral">Awaiting receipt</Badge>
                      )}
                      <ArrowRight className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Global Feedback Alert */}
      {feedback && (
        <div
          className={`p-4 rounded-lg flex items-start space-x-3 text-xs font-medium border ${
            feedback.type === 'success'
              ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success)]'
              : 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger)]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" strokeWidth={1.75} />
          ) : (
            <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" strokeWidth={1.75} />
          )}
          <div className="flex-1">
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600 text-sm font-semibold"
          >
            ×
          </button>
        </div>
      )}

      {/* Main Roster Panel */}
      <div className="surface-card overflow-hidden">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center">
                <Users className="w-4 h-4 mr-2 text-blue-600" />
                {isSuperAdmin ? 'Department Admins Roster' : 'Assigned Unit & Admin Summary'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isSuperAdmin
                  ? 'Every department administrator manages room availability, approves bookings, and views departmental utilization.'
                  : 'Assigned facility unit, room count, and current unit administrator.'}
              </p>
            </div>

            {(isSuperAdmin || departments.length > 1) && (
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by code, dept or admin..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}
          </div>

          {(isSuperAdmin || departments.length > 1) && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400 mr-1 flex items-center">
                  <Filter className="w-3 h-3 mr-1" /> Faculty:
                </span>
                {FACULTY_CODES.map((code) => (
                  <button
                    key={code}
                    onClick={() => setSelectedFaculty(code)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                      selectedFaculty === code
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>

              <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
                <button
                  onClick={() => setStatusFilter('all')}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                    statusFilter === 'all'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  All ({totalDepts})
                </button>
                <button
                  onClick={() => setStatusFilter('appointed')}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                    statusFilter === 'appointed'
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Appointed ({appointedCount})
                </button>
                <button
                  onClick={() => setStatusFilter('vacant')}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                    statusFilter === 'vacant'
                      ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Vacant ({vacantCount})
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Table View */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-400 font-medium border-b border-[var(--border)]">
              <tr>
                <th className="px-6 py-3.5">Department</th>
                <th className="px-6 py-3.5">Faculty Unit</th>
                <th className="px-4 py-3.5 text-center">Rooms</th>
                <th className="px-6 py-3.5">Assigned Department Admin</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                    No departments match your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const { department, unit, roomCount, adminAssignment } = row
                  const hasAdmin = !!adminAssignment

                  return (
                    <tr
                      key={department.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <span className="w-10 h-10 rounded-lg bg-[var(--brand-primary-soft)] border border-[var(--border)] text-[#0F3A60] dark:text-[#60A5FA] font-mono-code font-semibold flex items-center justify-center text-xs shrink-0">
                            {department.code}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                              <span>{department.name}</span>
                              {department.needs_admin_review && (
                                <Badge variant="warning" className="text-[11px] py-0 px-2">
                                  Seed — needs review
                                </Badge>
                              )}
                              {department.official_website_url && (
                                <a
                                  href={department.official_website_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-slate-400 hover:text-blue-600 transition-colors"
                                  title="Official Website"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400 uppercase font-semibold">
                              Faculty: {row.facultyCode}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                        {unit ? (
                          <span className="text-xs font-semibold">{unit.name}</span>
                        ) : (
                          <span className="text-slate-400">Auto-generates on appointment</span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {roomCount} {roomCount === 1 ? 'room' : 'rooms'}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        {hasAdmin ? (
                          <div className="flex items-center space-x-2.5">
                            <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center justify-center font-bold text-xs flex-shrink-0">
                              {adminAssignment.profiles?.full_name?.charAt(0) || 'A'}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span>{adminAssignment.profiles?.full_name || 'Assigned Admin'}</span>
                                <Badge variant="success" className="text-[9px] py-0 px-1.5">
                                  Active
                                </Badge>
                              </div>
                              <span className="text-[11px] text-slate-500">
                                {adminAssignment.profiles?.email_normalized}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="inline-flex items-center space-x-1.5 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg text-xs font-semibold border border-amber-200/60 dark:border-amber-900/40">
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                            <span>Vacant — Needs Admin</span>
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {isSuperAdmin && department.needs_admin_review && (
                            <Button
                              variant="outline"
                              size="sm"
                              isLoading={reviewingId === department.id}
                              onClick={() => handleConfirmReview(department)}
                              className="text-[11px] h-7 px-2.5 text-emerald-700 border-emerald-300"
                            >
                              Confirm RUET Review
                            </Button>
                          )}
                          {isSuperAdmin &&
                            (hasAdmin ? (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openAppointModal(department)}
                                  className="text-[11px] h-7 px-2.5 bg-white dark:bg-slate-900"
                                >
                                  Change
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  isLoading={revokingId === adminAssignment.id}
                                  onClick={() => handleRevoke(adminAssignment.id, department.name)}
                                  className="text-[11px] h-7 px-2.5"
                                >
                                  Revoke
                                </Button>
                              </>
                            ) : (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => openAppointModal(department)}
                                className="text-[11px] h-7 px-3 bg-blue-600 hover:bg-blue-700 shadow-sm"
                              >
                                <Plus className="w-3.5 h-3.5 mr-1" /> Appoint Admin
                              </Button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Appointment Modal */}
      {appointModalOpen && targetDept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-[var(--surface)] max-w-lg w-full p-6 rounded-xl border border-[var(--border)]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Appoint Department Admin
                  </h3>
                  <p className="text-xs text-slate-500">
                    Target: {targetDept.name} ({targetDept.code})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAppointModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleGrantDepartmentAdmin} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Select user from registered profiles
                </label>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium"
                >
                  <option value="">-- Choose a Faculty Member or Staff --</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.email_normalized}) — {p.user_category}{' '}
                      {p.student_or_staff_id ? `[${p.student_or_staff_id}]` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setAppointModalOpen(false)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={submitting}
                  className="text-xs bg-blue-600 hover:bg-blue-700 shadow-md"
                >
                  Confirm Appointment
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Department Modal */}
      {createDeptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-[var(--surface)] max-w-md w-full p-6 rounded-xl border border-[var(--border)]">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-4">
              Create Academic Department
            </h3>
            <form onSubmit={handleCreateDepartment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Faculty
                </label>
                <select
                  required
                  value={newDeptFacultyId}
                  onChange={(e) => setNewDeptFacultyId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Department Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Computer Science & Engineering"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Short Code
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CSE"
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Official RUET URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://www.cse.ruet.ac.bd"
                  value={newDeptUrl}
                  onChange={(e) => setNewDeptUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setCreateDeptOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
                  Create Department
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
