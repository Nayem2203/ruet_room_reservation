'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { Shield, CheckCircle2, Send, FileText, Download } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface ReviewDoc {
  id: string
  document_type: string
  original_filename: string
  mime_type: string
  size_bytes: number
  review_status: string
  downloadUrl: string
}

interface PendingOrg {
  id: string
  name: string
  slug: string
  organization_type: string
  verification_status: string
  description: string | null
  official_contact_email: string | null
  website_url: string | null
  verification_authority_unit_id?: string | null
  submitted_by: string
  created_at: string
  profiles?: {
    full_name: string
    email_normalized: string
    student_or_staff_id?: string | null
  } | null
  departments?: { name: string; code: string } | null
  documents?: ReviewDoc[]
  canDecide?: boolean
  proposed_membership?: {
    id: string
    organization_role: string
    membership_status: string
    can_apply_for_bookings: boolean
  } | null
}

type ReviewAction =
  | 'under_review'
  | 'changes_requested'
  | 'verified'
  | 'rejected'
  | 'suspended'
  | 'reinstated'

export default function OrganizationReviewDashboard() {
  const cachedOrgs = getCachedApiData<{ organizations: PendingOrg[] }>(
    '/api/admin/organizations/reviews'
  )
  const [orgs, setOrgs] = useState<PendingOrg[]>(() => cachedOrgs?.organizations || [])
  const [loading, setLoading] = useState(() => !cachedOrgs)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('pending')
  const [selectedOrg, setSelectedOrg] = useState<PendingOrg | null>(
    () => cachedOrgs?.organizations?.[0] || null
  )

  const [action, setAction] = useState<ReviewAction>('verified')
  const [publicNote, setPublicNote] = useState('')
  const [internalNote, setInternalNote] = useState('')
  const [activateProposedRep, setActivateProposedRep] = useState(true)
  const [grantBookingRights, setGrantBookingRights] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let ignore = false
    const load = async () => {
      if (!getCachedApiData('/api/admin/organizations/reviews')) {
        setLoading(true)
      }
      setError(null)
      try {
        const res = await apiFetch<{ organizations: PendingOrg[] }>(
          '/api/admin/organizations/reviews'
        )
        if (!ignore) {
          const list = res.organizations || []
          setOrgs(list)
          setSelectedOrg((prev) => (prev ? list.find((o) => o.id === prev.id) || list[0] || null : list[0] || null))
        }
      } catch (err) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'Unable to load organization reviews.')
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => {
      ignore = true
    }
  }, [refreshKey])

  const filteredOrgs = useMemo(() => {
    if (statusFilter === 'pending') {
      return orgs.filter((o) =>
        ['submitted', 'under_review', 'changes_requested'].includes(o.verification_status)
      )
    }
    if (statusFilter === 'all') return orgs
    return orgs.filter((o) => o.verification_status === statusFilter)
  }, [orgs, statusFilter])

  const handleDecision = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOrg) return
    setSubmitting(true)
    setStatusMessage(null)
    setError(null)

    try {
      const res = await apiFetch<{ forwardedToCentral?: boolean }>(
        `/api/admin/organizations/${selectedOrg.id}/review`,
        {
          method: 'POST',
          body: JSON.stringify({
            action,
            publicNote: publicNote.trim() || undefined,
            internalNote: internalNote.trim() || undefined,
            activateProposedRepresentative: action === 'verified' ? activateProposedRep : false,
            grantRepresentativeBookingRights:
              action === 'verified' && activateProposedRep ? grantBookingRights : false,
          }),
        }
      )
      setStatusMessage(
        res.forwardedToCentral
          ? `Department approved "${selectedOrg.name}" and forwarded it to Central DSW Office for final approval!`
          : `Organization "${selectedOrg.name}" marked as ${action.replace('_', ' ')}!`
      )
      setPublicNote('')
      setInternalNote('')
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review decision.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center">
            <Shield className="w-6 h-6 mr-2 text-[#0F766E]" />
            Organization Registration Reviewer Portal
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Review recognition applications, inspect private verification evidence, and govern active clubs
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
        >
          <option value="pending">Pending Queue</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="changes_requested">Changes Requested</option>
          <option value="verified">Verified Clubs</option>
          <option value="suspended">Suspended</option>
          <option value="all">All Records</option>
        </select>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-xs text-emerald-700 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin w-8 h-8 border-4 border-[#1D4ED8] border-t-transparent rounded-full mb-3" />
          <p className="text-sm text-slate-500">Loading applications...</p>
        </div>
      ) : filteredOrgs.length === 0 ? (
        <div className="surface-card p-12 text-center border-dashed">
          <CheckCircle2 className="w-10 h-10 text-[var(--success)] mx-auto mb-3" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">No matching records</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
            There are no organization applications in this filter state.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Queue */}
          <div className="lg:col-span-1 space-y-3">
            <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2 tabular-nums">
              Organizations ({filteredOrgs.length})
            </h2>

            {filteredOrgs.map((o) => (
              <div
                key={o.id}
                onClick={() => setSelectedOrg(o)}
                className={`p-4 rounded-lg border transition-colors cursor-pointer ${
                  selectedOrg?.id === o.id
                    ? 'border-[#1D4ED8] bg-blue-50/50 dark:bg-blue-950/40 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                }`}
              >
                <div className="flex justify-between items-start mb-1 gap-2">
                  <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {o.name}
                  </span>
                  <Badge
                    variant={
                      o.verification_status === 'verified'
                        ? 'success'
                        : o.verification_status === 'suspended'
                        ? 'danger'
                        : 'warning'
                    }
                  >
                    {o.verification_status}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500">
                  Applicant: {o.profiles?.full_name || 'Student'}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Submitted {new Date(o.created_at).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>

          {/* Review Workspace */}
          {selectedOrg && (
            <div className="lg:col-span-2 space-y-6">
              <div className="surface-card p-6 sm:p-7 space-y-6">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4 flex justify-between items-start gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {selectedOrg.name}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Type:{' '}
                      <span className="capitalize">
                        {selectedOrg.organization_type.replace('_', ' ')}
                      </span>
                      {selectedOrg.departments && ` • ${selectedOrg.departments.name}`}
                      {` • Applicant: ${selectedOrg.profiles?.full_name} (${selectedOrg.profiles?.email_normalized})`}
                    </p>
                    {selectedOrg.proposed_membership && (
                      <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                        Proposed Representative Role:{' '}
                        <strong className="capitalize">
                          {selectedOrg.proposed_membership.organization_role.replace('_', ' ')}
                        </strong>{' '}
                        (Status: {selectedOrg.proposed_membership.membership_status})
                      </p>
                    )}
                    {selectedOrg.organization_type === 'department_club' && (
                      <p className="text-[11px] font-medium text-[#0F3A60] dark:text-[#60A5FA] mt-1">
                        {selectedOrg.verification_authority_unit_id !== 'c0000001-0000-0000-0000-000000000001'
                          ? 'Stage 1/2 · Department Review (Approving forwards to Central DSW Office)'
                          : 'Stage 2/2 · Central DSW Final Approval (Department endorsed)'}
                      </p>
                    )}
                  </div>
                  <Badge variant="info">{selectedOrg.verification_status}</Badge>
                </div>

                {selectedOrg.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl">
                    {selectedOrg.description}
                  </p>
                )}

                {/* Uploaded Verification Documents */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2 flex items-center">
                    <FileText className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} /> Uploaded verification documents
                  </h3>
                  {!selectedOrg.documents || selectedOrg.documents.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No verification documents attached.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedOrg.documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {doc.original_filename}
                            </div>
                            <div className="text-slate-500">
                              {doc.document_type.replace('_', ' ')} •{' '}
                              {(doc.size_bytes / 1024).toFixed(1)} KB • Status: {doc.review_status}
                            </div>
                          </div>
                          <a
                            href={doc.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-100"
                          >
                            <Download className="w-3.5 h-3.5 mr-1" /> Open Document
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Decision Form (hidden for Super Admin oversight) */}
                {selectedOrg.canDecide === false ? (
                  <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] text-xs text-slate-600 dark:text-slate-300">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Read-only oversight mode
                    </p>
                    <p className="mt-1 leading-relaxed">
                      Super Admins manage the platform and cannot approve club registrations. Central clubs are reviewed by DSW Office Admin, and departmental clubs are reviewed by their Department Admin.
                    </p>
                  </div>
                ) : (
                <form onSubmit={handleDecision} className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                      Review Action *
                    </label>
                    <select
                      value={action}
                      onChange={(e) => setAction(e.target.value as ReviewAction)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
                    >
                      <option value="verified">
                        {selectedOrg.organization_type === 'department_club' &&
                        selectedOrg.verification_authority_unit_id !== 'c0000001-0000-0000-0000-000000000001'
                          ? 'Approve & Forward to Central DSW Office'
                          : 'Approve & Verify Organization'}
                      </option>
                      <option value="under_review">Mark Under Official Review</option>
                      <option value="changes_requested">Request Changes / More Evidence</option>
                      <option value="rejected">Reject Application</option>
                      <option value="suspended">Suspend Verified Organization</option>
                      <option value="reinstated">Reinstate Suspended Organization</option>
                    </select>
                  </div>

                  {action === 'verified' &&
                    !(
                      selectedOrg.organization_type === 'department_club' &&
                      selectedOrg.verification_authority_unit_id !== 'c0000001-0000-0000-0000-000000000001'
                    ) && (
                    <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-2.5 text-xs">
                      <p className="font-bold text-emerald-900 dark:text-emerald-200">
                        Separate Representative Authorization Controls:
                      </p>
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activateProposedRep}
                          onChange={(e) => {
                            setActivateProposedRep(e.target.checked)
                            if (!e.target.checked) setGrantBookingRights(false)
                          }}
                        />
                        <span>Activate applicant&apos;s membership &amp; Organization Admin role</span>
                      </label>
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={grantBookingRights}
                          disabled={!activateProposedRep}
                          onChange={(e) => setGrantBookingRights(e.target.checked)}
                        />
                        <span>Explicitly grant room booking representative permission (`can_apply_for_bookings`)</span>
                      </label>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                      Applicant-Visible Comment{' '}
                      {['changes_requested', 'rejected', 'suspended'].includes(action) && (
                        <span className="text-red-500">*</span>
                      )}
                    </label>
                    <textarea
                      rows={3}
                      required={['changes_requested', 'rejected', 'suspended'].includes(action)}
                      placeholder="Comment visible to the applicant on their status tracking timeline..."
                      value={publicNote}
                      onChange={(e) => setPublicNote(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                      Private Internal Reviewer Note (Never shown to applicant)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Confidential notes visible only to university reviewers..."
                      value={internalNote}
                      onChange={(e) => setInternalNote(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    />
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    <Button
                      type="submit"
                      variant={
                        action === 'verified' || action === 'reinstated'
                          ? 'primary'
                          : action === 'rejected' || action === 'suspended'
                          ? 'danger'
                          : 'secondary'
                      }
                      size="lg"
                      isLoading={submitting}
                    >
                      <Send className="w-4 h-4 mr-1.5" /> Submit Review Decision
                    </Button>
                  </div>
                </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
