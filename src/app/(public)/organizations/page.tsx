'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { Search, PlusCircle, Users, Building2 } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface Organization {
  id: string
  name: string
  slug: string
  organization_type: string
  department_id: string | null
  description: string | null
  official_contact_email: string | null
  website_url: string | null
  verification_status: string
  departments?: { name: string; code: string } | null
}

interface DepartmentOption {
  id: string
  name: string
  code: string
}

const ORG_TYPE_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'department_club', label: 'Departmental Club' },
  { value: 'central_club', label: 'Central Club' },
  { value: 'university_society', label: 'University Society' },
  { value: 'student_team', label: 'Student Team' },
  { value: 'department_unit', label: 'Department Unit' },
]

export default function OrganizationsDirectoryPage() {
  const { user } = useAuth()
  const showRegisterButton =
    !user || user.userCategory === 'student' || user.userCategory === 'faculty'
  const [organizations, setOrganizations] = useState<Organization[]>(
    () =>
      getCachedApiData<{ organizations: Organization[] }>('/api/organizations')?.organizations ??
      []
  )
  const [departments, setDepartments] = useState<DepartmentOption[]>(
    () =>
      getCachedApiData<{ departments: DepartmentOption[] }>('/api/departments')?.departments ??
      []
  )
  const [loading, setLoading] = useState(
    () => !getCachedApiData<{ organizations: Organization[] }>('/api/organizations')
  )
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [filterDepartment, setFilterDepartment] = useState('all')

  useEffect(() => {
    let ignore = false
    apiFetch<{ departments: DepartmentOption[] }>('/api/departments')
      .then((res) => {
        if (!ignore) setDepartments(res.departments || [])
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams()
    if (search.trim()) params.set('q', search.trim())
    if (filterType !== 'all') params.set('type', filterType)
    if (filterDepartment !== 'all') params.set('departmentId', filterDepartment)
    const qs = params.toString()
    const url = `/api/organizations${qs ? `?${qs}` : ''}`

    const loadOrgs = async () => {
      const cached = getCachedApiData<{ organizations: Organization[] }>(url)
      if (!cached) {
        setLoading(true)
      } else if (!ignore) {
        setOrganizations(cached.organizations || [])
        setLoading(false)
      }
      setError(null)
      try {
        const data = await apiFetch<{ organizations: Organization[] }>(url)
        if (!ignore) setOrganizations(data.organizations || [])
      } catch (err) {
        if (!ignore && !cached) {
          setError(err instanceof Error ? err.message : 'Failed to load organizations.')
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    const delay = search.trim().length > 0 ? 150 : 0
    const timer = window.setTimeout(loadOrgs, delay)
    return () => {
      ignore = true
      window.clearTimeout(timer)
    }
  }, [search, filterType, filterDepartment])

  return (
    <div className="min-h-screen bg-[var(--background)] py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Clubs &amp; Organizations
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Verified RUET student organizations, societies, and project teams eligible for campus room bookings.
            </p>
          </div>

          {showRegisterButton && (
            <div className="flex space-x-3">
              <Link href="/organizations/register">
                <Button variant="primary" size="md">
                  <PlusCircle className="w-4 h-4 mr-2" strokeWidth={1.75} />
                  Register an organization
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Filter and Search Bar */}
        <div className="surface-card p-4 mb-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search verified organizations..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div className="flex items-center space-x-2 w-full md:w-auto">
              <Building2 className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <select
                value={filterDepartment}
                onChange={(e) => setFilterDepartment(e.target.value)}
                className="w-full md:w-64 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium focus:outline-none"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase mr-1">Type:</span>
            {ORG_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFilterType(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filterType === opt.value
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Grid */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="inline-block animate-spin w-8 h-8 border-4 border-[#1D4ED8] border-t-transparent rounded-full mb-3" />
            <p className="text-sm text-slate-500">Loading organizations...</p>
          </div>
        ) : organizations.length === 0 ? (
          <div className="surface-card p-12 text-center border-dashed">
            <Users className="w-10 h-10 text-slate-400 mx-auto mb-3 opacity-60" strokeWidth={1.75} />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              No verified organizations found
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5">
              There are currently no verified organizations matching your filter. You can submit a new organization for university verification.
            </p>
            <Link href="/organizations/register">
              <Button variant="primary" size="sm">
                <PlusCircle className="w-4 h-4 mr-1.5" strokeWidth={1.75} /> Register a new club
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {organizations.map((org) => (
              <div
                key={org.id}
                className="surface-card p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {org.organization_type.replace('_', ' ')}
                    </span>
                    <Badge variant="success">Verified</Badge>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
                    {org.name}
                  </h3>

                  {org.departments && (
                    <p className="text-xs text-[#0F766E] dark:text-teal-400 font-medium mb-3">
                      Affiliation: {org.departments.name} ({org.departments.code})
                    </p>
                  )}

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 mb-6">
                    {org.description || 'No description provided.'}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  {org.official_contact_email ? (
                    <span className="text-[11px] text-slate-500 truncate max-w-[160px]">
                      {org.official_contact_email}
                    </span>
                  ) : (
                    <span />
                  )}

                  <Link href={`/organizations/${org.slug}`}>
                    <Button variant="outline" size="sm" className="text-xs">
                      View Details
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
