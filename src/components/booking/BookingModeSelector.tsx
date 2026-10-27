'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { User, Users, AlertCircle, Check } from 'lucide-react'

export interface BookingModeSelection {
  mode: 'individual' | 'organization'
  organizationId?: string
  organizationName?: string
}

interface AuthorizedOrg {
  id: string
  name: string
  slug: string
  organization_role: string
}

interface BookingModeSelectorProps {
  value: BookingModeSelection
  onChange: (selection: BookingModeSelection) => void
}

interface MembershipQueryResult {
  organization_id: string
  organization_role: string
  can_apply_for_bookings: boolean
  membership_status: string
  organizations: {
    id: string
    name: string
    slug: string
    verification_status: string
  } | null
}

export const BookingModeSelector: React.FC<BookingModeSelectorProps> = ({ value, onChange }) => {
  const [authorizedOrgs, setAuthorizedOrgs] = useState<AuthorizedOrg[]>([])
  const [loadingOrgs, setLoadingOrgs] = useState(false)

  useEffect(() => {
    const fetchEligibleOrgs = async () => {
      setLoadingOrgs(true)
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        setLoadingOrgs(false)
        return
      }

      // Query organizations where user has active membership, verified org, and can_apply_for_bookings = true
      const { data, error } = await supabase
        .from('organization_memberships')
        .select(`
          organization_id,
          organization_role,
          can_apply_for_bookings,
          membership_status,
          organizations:organization_id (
            id,
            name,
            slug,
            verification_status
          )
        `)
        .eq('user_id', user.id)
        .eq('membership_status', 'active')
        .eq('can_apply_for_bookings', true)

      if (data && !error) {
        const eligible = (data as unknown as MembershipQueryResult[])
          .filter((item) => item.organizations?.verification_status === 'verified')
          .map((item) => ({
            id: item.organizations!.id,
            name: item.organizations!.name,
            slug: item.organizations!.slug,
            organization_role: item.organization_role,
          }))

        setAuthorizedOrgs(eligible)
      }
      setLoadingOrgs(false)
    }

    fetchEligibleOrgs()
  }, [])

  const handleSelectMode = (mode: 'individual' | 'organization') => {
    if (mode === 'individual') {
      onChange({ mode: 'individual' })
    } else {
      if (authorizedOrgs.length > 0) {
        onChange({
          mode: 'organization',
          organizationId: authorizedOrgs[0].id,
          organizationName: authorizedOrgs[0].name,
        })
      } else {
        onChange({ mode: 'organization' })
      }
    }
  }

  return (
    <div className="w-full space-y-5">
      <div>
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide mb-1">
          Who are you booking this room for? <span className="text-red-500">*</span>
        </label>
        <p className="text-xs text-slate-500">
          Choose whether this application is for individual academic study or on behalf of an authorized student organization.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Individual Option */}
        <div
          onClick={() => handleSelectMode('individual')}
          className={`p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
            value.mode === 'individual'
              ? 'border-[#1D4ED8] bg-blue-50/50 dark:bg-blue-950/30 shadow-sm'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              {value.mode === 'individual' && (
                <div className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5" />
                </div>
              )}
            </div>

            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Myself (Individual)
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              Apply in your own name for academic study, research, or faculty consultation.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            ✓ Available to all signed-in students
          </div>
        </div>

        {/* Organization Option */}
        <div
          onClick={() => handleSelectMode('organization')}
          className={`p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
            value.mode === 'organization'
              ? 'border-[#0F766E] bg-teal-50/50 dark:bg-teal-950/30 shadow-sm'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-950 text-[#0F766E] dark:text-[#2DD4BF] flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              {value.mode === 'organization' && (
                <div className="w-6 h-6 rounded-full bg-[#0F766E] text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5" />
                </div>
              )}
            </div>

            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              On Behalf of a Club / Organization
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              Apply for university-approved club workshops, competitions, seminars, or society meetings.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
            {authorizedOrgs.length > 0 ? (
              <span className="font-semibold text-[#0F766E] dark:text-[#2DD4BF]">
                ✓ {authorizedOrgs.length} authorized organization(s) available
              </span>
            ) : (
              <span>Requires verified club & booking permission</span>
            )}
          </div>
        </div>
      </div>

      {/* Organization Dropdown if mode is organization */}
      {value.mode === 'organization' && (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          {loadingOrgs ? (
            <p className="text-xs text-slate-500 italic">Verifying your booking permissions...</p>
          ) : authorizedOrgs.length > 0 ? (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Select Authorized Organization <span className="text-red-500">*</span>
              </label>
              <select
                value={value.organizationId || ''}
                onChange={(e) => {
                  const selected = authorizedOrgs.find((o) => o.id === e.target.value)
                  onChange({
                    mode: 'organization',
                    organizationId: e.target.value,
                    organizationName: selected?.name,
                  })
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              >
                {authorizedOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.organization_role})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-4 rounded-xl border border-amber-200 dark:border-amber-800 space-y-2">
              <div className="flex items-center space-x-2 font-bold">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>No Authorized Organizations Found</span>
              </div>
              <p>
                You do not currently have active booking representative permissions for any verified club. Membership alone does not permit club room bookings.
              </p>
              <div className="pt-2 flex space-x-4">
                <Link href="/organizations" className="font-bold underline text-[#1D4ED8]">
                  Join an Existing Club
                </Link>
                <Link href="/organizations/register" className="font-bold underline text-[#0F766E]">
                  Register a New Club
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
