'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Search, PlusCircle, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface Organization {
  id: string
  name: string
  slug: string
  organization_type: string
  description: string | null
  official_contact_email: string | null
  website_url: string | null
  verification_status: string
  departments?: { name: string; code: string } | null
}

export default function OrganizationsDirectoryPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('all')

  useEffect(() => {
    const fetchOrgs = async () => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('organizations')
        .select('*, departments(name, code)')
        .eq('verification_status', 'verified')
        .order('name', { ascending: true })

      if (data && !error) {
        setOrganizations(data as unknown as Organization[])
      }
      setLoading(false)
    }

    fetchOrgs()
  }, [])

  const filtered = organizations.filter((org) => {
    const matchesSearch = org.name.toLowerCase().includes(search.toLowerCase()) ||
      org.description?.toLowerCase().includes(search.toLowerCase())
    const matchesType = filterType === 'all' || org.organization_type === filterType
    return matchesSearch && matchesType
  })

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
              Directorate of Students Welfare (DSW) Affiliated
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1">
              Clubs & University Organizations
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Browse officially recognized student clubs, technical societies, and departmental teams at RUET
            </p>
          </div>

          <div className="flex space-x-3">
            <Link href="/organizations/register">
              <Button variant="primary" size="md">
                <PlusCircle className="w-4 h-4 mr-2" />
                Register an Organization
              </Button>
            </Link>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="glass-card rounded-2xl p-4 mb-8 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search organizations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <span className="text-xs font-semibold text-slate-500 uppercase">Type:</span>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="department_club">Departmental Club</option>
            <option value="central_club">Central Club</option>
            <option value="university_society">University Society</option>
            <option value="student_team">Student Team</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin w-8 h-8 border-4 border-[#1D4ED8] border-t-transparent rounded-full mb-3" />
          <p className="text-sm text-slate-500">Loading organizations...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <Users className="w-12 h-12 text-slate-400 mx-auto mb-3 opacity-50" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">No Verified Organizations Found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-6">
            There are currently no verified organizations matching your filter. You can submit a new organization for university verification.
          </p>
          <Link href="/organizations/register">
            <Button variant="primary" size="sm">
              <PlusCircle className="w-4 h-4 mr-1.5" /> Register a New Club
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((org) => (
            <div
              key={org.id}
              className="glass-card rounded-2xl p-6 flex flex-col justify-between border border-slate-200/90 dark:border-slate-800"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {org.organization_type.replace('_', ' ')}
                  </span>
                  <Badge variant="success">
                    Verified
                  </Badge>
                </div>

                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
                  {org.name}
                </h3>

                {org.departments && (
                  <p className="text-xs text-[#0F766E] font-medium mb-3">
                    Affiliation: {org.departments.name}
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
