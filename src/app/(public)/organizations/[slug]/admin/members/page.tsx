'use client'

import React, { useEffect, useState, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { apiFetch } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import {
  Users,
  CheckCircle2,
  ArrowLeft,
  KeyRound,
  RefreshCw,
  XCircle,
  ShieldAlert,
} from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface OrgSummary {
  id: string
  name: string
  slug: string
  verification_status: string
  current_committee_valid_from: string | null
  current_committee_valid_until: string | null
}

interface OrgMembershipItem {
  id: string
  user_id: string
  organization_role: string
  membership_status: string
  can_apply_for_bookings: boolean
  valid_from: string | null
  valid_until: string | null
  profiles?: {
    full_name: string
    email_normalized: string
    student_or_staff_id?: string | null
  } | null
}

const ROLE_OPTIONS = [
  { value: 'member', label: 'Member' },
  { value: 'booking_representative', label: 'Booking Representative' },
  { value: 'president', label: 'President' },
  { value: 'general_secretary', label: 'General Secretary' },
  { value: 'advisor', label: 'Advisor' },
  { value: 'organization_admin', label: 'Organization Admin' },
]

function OrgAdminMembersContent() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string
  const { user, isLoaded } = useAuth()

  const [org, setOrg] = useState<OrgSummary | null>(null)
  const [members, setMembers] = useState<OrgMembershipItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  // Grant booking rights modal state
  const [grantTarget, setGrantTarget] = useState<OrgMembershipItem | null>(null)
  const [grantFrom, setGrantFrom] = useState('')
  const [grantUntil, setGrantUntil] = useState('')

  // Committee renewal modal state
  const [showRenewal, setShowRenewal] = useState(false)
  const [renewalFrom, setRenewalFrom] = useState('')
  const [renewalUntil, setRenewalUntil] = useState('')
  const [selectedRepIds, setSelectedRepIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isLoaded && !user) {
      router.push(`/login?next=/organizations/${slug}/admin/members`)
    }
  }, [isLoaded, user, router, slug])

  useEffect(() => {
    if (!user || !slug) return
    let ignore = false

    const loadMembers = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await apiFetch<{ organization: OrgSummary; members: OrgMembershipItem[] }>(
          `/api/organizations/${encodeURIComponent(slug)}/members`
        )
        if (!ignore) {
          setOrg(res.organization)
          setMembers(res.members || [])
        }
      } catch (err) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'Unable to load organization members.')
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    loadMembers()
    return () => {
      ignore = true
    }
  }, [slug, user, refreshKey])

  const handleMembershipAction = async (
    membershipId: string,
    action: 'approve' | 'decline' | 'revoke' | 'update_role',
    organizationRole?: string,
    note?: string
  ) => {
    if (!org) return
    if (action === 'revoke' && !window.confirm('Revoke this user membership and booking access?')) {
      return
    }
    setMessage(null)
    setError(null)
    try {
      await apiFetch(`/api/organizations/${org.id}/members/${membershipId}`, {
        method: 'POST',
        body: JSON.stringify({ action, organizationRole, note }),
      })
      setMessage(`Membership action "${action}" applied successfully.`)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Membership action failed.')
    }
  }

  const openGrantModal = (m: OrgMembershipItem) => {
    const today = new Date().toISOString().split('T')[0]
    const nextYear = new Date()
    nextYear.setFullYear(nextYear.getFullYear() + 1)
    setGrantTarget(m)
    setGrantFrom(m.valid_from ? m.valid_from.split('T')[0] : today)
    setGrantUntil(
      m.valid_until
        ? m.valid_until.split('T')[0]
        : org?.current_committee_valid_until
        ? org.current_committee_valid_until.split('T')[0]
        : nextYear.toISOString().split('T')[0]
    )
  }

  const handleConfirmGrantBooking = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!org || !grantTarget) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await apiFetch(`/api/organizations/${org.id}/members/${grantTarget.id}/booking-permission`, {
        method: 'PATCH',
        body: JSON.stringify({
          canApplyForBookings: true,
          validFrom: grantFrom || null,
          validUntil: grantUntil || null,
        }),
      })
      setMessage(`Booking representative permission granted to ${grantTarget.profiles?.full_name || 'member'}.`)
      setGrantTarget(null)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to grant booking permission.')
    } finally {
      setBusy(false)
    }
  }

  const handleRevokeBookingRights = async (m: OrgMembershipItem) => {
    if (!org) return
    if (
      !window.confirm(
        `Revoke room booking permission for ${m.profiles?.full_name || 'this member'}? Prior booking history will remain preserved.`
      )
    ) {
      return
    }
    setError(null)
    setMessage(null)
    try {
      await apiFetch(`/api/organizations/${org.id}/members/${m.id}/booking-permission`, {
        method: 'PATCH',
        body: JSON.stringify({ canApplyForBookings: false }),
      })
      setMessage('Booking representative permission revoked.')
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke permission.')
    }
  }

  const openRenewalModal = () => {
    const today = new Date().toISOString().split('T')[0]
    const nextYear = new Date()
    nextYear.setFullYear(nextYear.getFullYear() + 1)
    setRenewalFrom(today)
    setRenewalUntil(nextYear.toISOString().split('T')[0])
    setSelectedRepIds(members.filter((m) => m.can_apply_for_bookings).map((m) => m.id))
    setShowRenewal(true)
  }

  const handleCommitteeRenewal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!org) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const res = await apiFetch<{ revokedCount: number; grantedCount: number }>(
        `/api/organizations/${org.id}/committee-renewal`,
        {
          method: 'POST',
          body: JSON.stringify({
            committeeValidFrom: renewalFrom,
            committeeValidUntil: renewalUntil,
            newRepresentativeMembershipIds: selectedRepIds,
          }),
        }
      )
      setMessage(
        `Committee term renewed: ${res.revokedCount} prior permission(s) expired, ${res.grantedCount} representative(s) authorized.`
      )
      setShowRenewal(false)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Committee renewal failed.')
    } finally {
      setBusy(false)
    }
  }

  const pendingRequests = members.filter((m) => m.membership_status === 'requested')
  const activeMembers = members.filter((m) => m.membership_status === 'active')
  const otherMembers = members.filter(
    (m) => m.membership_status !== 'requested' && m.membership_status !== 'active'
  )

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <Link
        href={`/organizations/${slug}`}
        className="inline-flex items-center text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Club Details
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center">
            <Users className="w-6 h-6 mr-2 text-[#1D4ED8]" />
            {org ? `${org.name} — Member & Permission Administration` : 'Member Administration'}
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Approve members, assign committee roles, and explicitly authorize booking representatives
          </p>
        </div>

        {org && (
          <Button variant="primary" size="md" onClick={openRenewalModal}>
            <RefreshCw className="w-4 h-4 mr-2" /> Committee Renewal
          </Button>
        )}
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center">
          <ShieldAlert className="w-4 h-4 mr-2 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div className="mb-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-800 dark:text-blue-300">
          {message}
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin w-8 h-8 border-4 border-[#1D4ED8] border-t-transparent rounded-full mb-3" />
          <p className="text-sm text-slate-500">Loading members...</p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Pending Join Requests */}
          {pendingRequests.length > 0 && (
            <div className="surface-card border-[var(--warning-border)] overflow-hidden">
              <div className="p-4 border-b border-[var(--warning-border)] bg-[var(--warning-bg)]">
                <h2 className="text-xs font-semibold text-[var(--warning)] tabular-nums">
                  Pending membership requests ({pendingRequests.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingRequests.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {m.profiles?.full_name || 'Student Member'}
                        </span>
                        <Badge variant="warning">requested</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {m.profiles?.email_normalized}
                        {m.profiles?.student_or_staff_id ? ` • ID: ${m.profiles.student_or_staff_id}` : ''}
                        {' • '}Requested Role: <strong className="capitalize">{m.organization_role.replace('_', ' ')}</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleMembershipAction(m.id, 'approve', m.organization_role)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleMembershipAction(m.id, 'decline')}
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" /> Decline
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Members & Booking Representatives */}
          <div className="surface-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--surface-subtle)] flex flex-col sm:flex-row justify-between sm:items-center gap-2">
              <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                Active members ({activeMembers.length})
              </h2>
              <div className="text-[11px] text-slate-500">
                Membership alone does not grant room booking rights — authorize representatives explicitly.
              </div>
            </div>

            {activeMembers.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No active members yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeMembers.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {m.profiles?.full_name || 'Member'}
                        </span>
                        <Badge variant="success">active</Badge>
                        {m.can_apply_for_bookings && (
                          <Badge variant="info">Booking Rep</Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {m.profiles?.email_normalized}
                        {m.profiles?.student_or_staff_id ? ` • ID: ${m.profiles.student_or_staff_id}` : ''}
                      </p>
                      {m.can_apply_for_bookings && (m.valid_from || m.valid_until) && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                          Booking validity: {m.valid_from ? new Date(m.valid_from).toLocaleDateString() : 'Now'} →{' '}
                          {m.valid_until ? new Date(m.valid_until).toLocaleDateString() : 'No expiry'}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={m.organization_role}
                        onChange={(e) =>
                          handleMembershipAction(m.id, 'update_role', e.target.value)
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                      >
                        {ROLE_OPTIONS.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>

                      {m.can_apply_for_bookings ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleRevokeBookingRights(m)}
                          className="text-xs"
                        >
                          <KeyRound className="w-3.5 h-3.5 mr-1" /> Revoke Booking Rights
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openGrantModal(m)}
                          className="text-xs"
                        >
                          <KeyRound className="w-3.5 h-3.5 mr-1" /> Grant Booking Rights
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleMembershipAction(m.id, 'revoke')}
                        className="text-xs text-red-600 hover:text-red-700"
                      >
                        Revoke Member
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Historical / Declined / Revoked */}
          {otherMembers.length > 0 && (
            <div className="surface-card overflow-hidden">
              <div className="p-4 border-b border-[var(--border)] bg-[var(--surface-subtle)]">
                <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  Former / declined records ({otherMembers.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {otherMembers.map((m) => (
                  <div key={m.id} className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {m.profiles?.full_name}
                      </span>{' '}
                      <span className="text-slate-500">({m.profiles?.email_normalized})</span>
                    </div>
                    <Badge variant="danger">{m.membership_status}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Grant Booking Permission Modal */}
      {grantTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 max-w-md w-full">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              Authorize Booking Representative
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Grant {grantTarget.profiles?.full_name} permission to submit room booking requests for{' '}
              <strong>{org?.name}</strong>.
            </p>
            <form onSubmit={handleConfirmGrantBooking} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Valid From
                </label>
                <input
                  type="date"
                  required
                  value={grantFrom}
                  onChange={(e) => setGrantFrom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Valid Until (Committee Expiry)
                </label>
                <input
                  type="date"
                  required
                  value={grantUntil}
                  onChange={(e) => setGrantUntil(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setGrantTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={busy}>
                  Grant Booking Permission
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Committee Renewal Modal */}
      {showRenewal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              Annual Executive Committee Renewal
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Renewing the committee automatically expires all prior booking representative permissions without deleting historical booking records, and updates the active term without re-verifying the organization.
            </p>
            <form onSubmit={handleCommitteeRenewal} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    New Term Start
                  </label>
                  <input
                    type="date"
                    required
                    value={renewalFrom}
                    onChange={(e) => setRenewalFrom(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    New Term Expiry
                  </label>
                  <input
                    type="date"
                    required
                    value={renewalUntil}
                    onChange={(e) => setRenewalUntil(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Select Incoming Booking Representatives ({selectedRepIds.length} selected)
                </label>
                <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                  {activeMembers.map((m) => {
                    const checked = selectedRepIds.includes(m.id)
                    return (
                      <label
                        key={m.id}
                        className="flex items-center justify-between p-2.5 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {m.profiles?.full_name}
                          </span>{' '}
                          <span className="text-slate-500 capitalize">
                            ({m.organization_role.replace('_', ' ')})
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedRepIds((prev) => [...prev, m.id])
                            } else {
                              setSelectedRepIds((prev) => prev.filter((id) => id !== m.id))
                            }
                          }}
                          className="rounded border-slate-300 text-[#1D4ED8]"
                        />
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowRenewal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={busy}>
                  Confirm Committee Renewal
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function OrgAdminMembersPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-20 text-center text-sm text-slate-500">
          Loading members management...
        </div>
      }
    >
      <OrgAdminMembersContent />
    </Suspense>
  )
}
