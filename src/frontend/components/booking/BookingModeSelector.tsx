'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { User, Users, AlertCircle, Check } from 'lucide-react'

export interface BookingModeSelection {
  mode: 'individual' | 'organization'
  organizationId?: string
  organizationName?: string
  organizationRole?: string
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

export const BookingModeSelector: React.FC<BookingModeSelectorProps> = ({ value, onChange }) => {
  const { user } = useAuth()
  const isNonStudent = Boolean(user && user.userCategory !== 'student')
  const [authorizedOrgs, setAuthorizedOrgs] = useState<AuthorizedOrg[]>([])
  const [loadingOrgs, setLoadingOrgs] = useState(false)

  useEffect(() => {
    if (isNonStudent) return
    const fetchEligibleOrgs = async () => {
      setLoadingOrgs(true)
      try {
        const res = await apiFetch<{ organizations: AuthorizedOrg[] }>('/api/organizations/eligible')
        setAuthorizedOrgs(res.organizations ?? [])
      } catch {
        setAuthorizedOrgs([])
      } finally {
        setLoadingOrgs(false)
      }
    }

    fetchEligibleOrgs()
  }, [isNonStudent])

  const handleSelectMode = (mode: 'individual' | 'organization') => {
    if (mode === 'individual') {
      onChange({ mode: 'individual' })
    } else if (authorizedOrgs.length > 0) {
      onChange({
        mode: 'organization',
        organizationId: authorizedOrgs[0].id,
        organizationName: authorizedOrgs[0].name,
        organizationRole: authorizedOrgs[0].organization_role,
      })
    } else {
      onChange({ mode: 'organization' })
    }
  }

  return (
    <div className="w-full space-y-4">
      <div>
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          Booking applicant capacity <span className="text-[var(--danger)]">*</span>
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Select whether this request is submitted under your personal account or on behalf of a verified club or organization.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Booking mode"
        className={`grid grid-cols-1 ${isNonStudent ? '' : 'md:grid-cols-2'} gap-3.5`}
      >
        <button
          type="button"
          role="radio"
          aria-checked={value.mode === 'individual'}
          onClick={() => handleSelectMode('individual')}
          className={`text-left p-4 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A] ${
            value.mode === 'individual'
              ? 'border-[#0F3A60] dark:border-[#60A5FA] bg-[var(--brand-primary-soft)]/50 dark:bg-blue-950/30'
              : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] text-[#0F3A60] dark:text-[#60A5FA] flex items-center justify-center">
                <User className="w-4 h-4" strokeWidth={1.75} />
              </div>
              {value.mode === 'individual' && (
                <span className="w-5 h-5 rounded-full bg-[#0F3A60] dark:bg-[#1E5F9A] text-white flex items-center justify-center">
                  <Check className="w-3 h-3" strokeWidth={2.2} />
                </span>
              )}
            </div>

            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Personal (Individual)
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Apply in your own name for academic study, research, or faculty consultation.
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[var(--border)] text-xs font-medium text-[var(--success)]">
            Available to all signed-in users
          </div>
        </button>

        {!isNonStudent && (
          <button
            type="button"
            role="radio"
            aria-checked={value.mode === 'organization'}
            onClick={() => handleSelectMode('organization')}
            className={`text-left p-4 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A] ${
              value.mode === 'organization'
                ? 'border-[#0F3A60] dark:border-[#60A5FA] bg-[var(--brand-primary-soft)]/50 dark:bg-blue-950/30'
                : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] text-[#0F3A60] dark:text-[#60A5FA] flex items-center justify-center">
                  <Users className="w-4 h-4" strokeWidth={1.75} />
                </div>
                {value.mode === 'organization' && (
                  <span className="w-5 h-5 rounded-full bg-[#0F3A60] dark:bg-[#1E5F9A] text-white flex items-center justify-center">
                    <Check className="w-3 h-3" strokeWidth={2.2} />
                  </span>
                )}
              </div>

              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Club or organization
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Apply for verified club workshops, competitions, seminars, or society meetings.
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[var(--border)] text-xs text-slate-500 dark:text-slate-400">
              {authorizedOrgs.length > 0 ? (
                <span className="font-medium text-[var(--success)] tabular-nums">
                  {authorizedOrgs.length} authorized organization(s) available
                </span>
              ) : (
                <span>Requires verified club booking role</span>
              )}
            </div>
          </button>
        )}
      </div>

      {!isNonStudent && value.mode === 'organization' && (
        <div className="p-4 rounded-lg bg-[var(--surface)] border border-[var(--border)] space-y-3">
          {loadingOrgs ? (
            <p className="text-xs text-slate-500">Verifying your organization booking permissions...</p>
          ) : authorizedOrgs.length > 0 ? (
            <div>
              <label
                htmlFor="org-booking-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Authorized organization <span className="text-[var(--danger)]">*</span>
              </label>
              <select
                id="org-booking-select"
                value={value.organizationId || ''}
                onChange={(e) => {
                  const selected = authorizedOrgs.find((o) => o.id === e.target.value)
                  onChange({
                    mode: 'organization',
                    organizationId: e.target.value,
                    organizationName: selected?.name,
                    organizationRole: selected?.organization_role,
                  })
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
              >
                {authorizedOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} — {org.organization_role}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-xs text-[var(--warning)] bg-[var(--warning-bg)] p-3.5 rounded-lg border border-[var(--warning-border)] space-y-2">
              <div className="flex items-center space-x-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>No authorized organizations found</span>
              </div>
              <p className="text-slate-700 dark:text-slate-300">
                Ask an administrator of your organization to add you with booking permission, or submit a Personal request instead.
              </p>
              <div className="pt-1 flex flex-wrap gap-4">
                <Link href="/organizations" className="font-medium underline text-[#0F3A60] dark:text-[#60A5FA]">
                  Join an existing club
                </Link>
                <Link href="/organizations/register" className="font-medium underline text-[#0F3A60] dark:text-[#60A5FA]">
                  Register a new club
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
