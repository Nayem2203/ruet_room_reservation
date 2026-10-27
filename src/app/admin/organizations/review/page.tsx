'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import {
  Shield,
  CheckCircle2,
  Send
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'


interface PendingOrg {
  id: string
  name: string
  slug: string
  organization_type: string
  verification_status: string
  submitted_by: string
  created_at: string
  profiles?: { full_name: string; email_normalized: string } | null
  departments?: { name: string; code: string } | null
}

export default function OrganizationReviewDashboard() {
  const router = useRouter()
  const [orgs, setOrgs] = useState<PendingOrg[]>([])
  const [loading, setLoading] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null)
  const [selectedOrg, setSelectedOrg] = useState<PendingOrg | null>(null)
  const [action, setAction] = useState<'verified' | 'changes_requested' | 'rejected' | 'under_review'>('verified')
  const [publicNote, setPublicNote] = useState('')
  const [internalNote, setInternalNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let ignore = false

    const loadApplications = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login?next=/admin/organizations/review')
        return
      }

      // Check role assignment
      const { data: roles } = await supabase
        .from('role_assignments')
        .select('role_key')
        .eq('user_id', user.id)
        .is('revoked_at', null)

      const ok = (roles ?? []).some((r: { role_key: string }) =>
        ['super_admin', 'facility_admin', 'department_admin'].includes(r.role_key)
      )
      setIsAuthorized(ok)

      if (!ok) {
        if (!ignore) setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('organizations')
        .select('*, profiles:submitted_by(full_name, email_normalized), departments(name, code)')
        .in('verification_status', ['submitted', 'under_review', 'changes_requested'])
        .order('created_at', { ascending: false })

      if (!ignore) {
        if (data && !error) {
          const typedOrgs = data as unknown as PendingOrg[]
          setOrgs(typedOrgs)
          if (typedOrgs.length > 0) {
            setSelectedOrg((prev) => (prev ? typedOrgs.find((o) => o.id === prev.id) || typedOrgs[0] : typedOrgs[0]))
          } else {
            setSelectedOrg(null)
          }
        }
        setLoading(false)
      }
    }


    loadApplications()

    return () => {
      ignore = true
    }
  }, [router, refreshKey])

  const handleDecision = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOrg) return
    setSubmitting(true)
    setStatusMessage(null)

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) return

      // 1. Update organization verification status
      const updates = {
        verification_status: action,
        updated_at: new Date().toISOString(),
        ...(action === 'verified' ? { verified_by: user.id, verified_at: new Date().toISOString() } : {}),
        ...(action === 'rejected' ? { rejection_reason: publicNote || 'Application did not meet university recognition criteria.' } : {}),
        ...(internalNote ? { verification_notes_internal: internalNote } : {}),
      }

      const { error: updateError } = await supabase
        .from('organizations')
        .update(updates)
        .eq('id', selectedOrg.id)

      if (updateError) {
        setStatusMessage(`Error: ${updateError.message}`)
        setSubmitting(false)
        return
      }

      // 2. Record review audit event
      await supabase.from('organization_registration_reviews').insert({
        organization_id: selectedOrg.id,
        reviewer_id: user.id,
        action: action,
        public_note: publicNote || null,
        internal_note: internalNote || null,
      })

      setStatusMessage(`Application marked as ${action}!`)
      setPublicNote('')
      setInternalNote('')
      setRefreshKey((prev) => prev + 1)
    } catch {
      setStatusMessage('Failed to submit decision. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!loading && isAuthorized === false) {
    return (
      <div className="min-h-screen bg-ambient-glow py-20">
        <div className="max-w-md mx-auto px-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-sm">
            <Shield className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Reviewer Portal Restricted</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
            This verification portal is designated exclusively for Directorate of Students' Welfare (DSW) and appointed university reviewers. Your account is registered as a general applicant.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/organizations">
              <Button variant="primary" size="md">Browse Organizations</Button>
            </Link>
            <Link href="/rooms">
              <Button variant="outline" size="md">Browse Rooms</Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Page Title */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center">
          <Shield className="w-6 h-6 mr-2 text-[#0F766E]" />
          Organization Registration Reviewer Portal
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Review student club recognition applications, inspect evidence, and manage verification status
        </p>
      </div>

      {loading ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin w-8 h-8 border-4 border-[#1D4ED8] border-t-transparent rounded-full mb-3" />
          <p className="text-sm text-slate-500">Loading pending applications...</p>
        </div>
      ) : orgs.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Review Queue Clear</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
            There are no pending club registration applications requiring review at this time.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Applications Queue */}
          <div className="lg:col-span-1 space-y-3">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Pending Applications ({orgs.length})
            </h2>

            {orgs.map((o) => (
              <div
                key={o.id}
                onClick={() => setSelectedOrg(o)}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  selectedOrg?.id === o.id
                    ? 'border-[#1D4ED8] bg-blue-50/50 dark:bg-blue-950/40 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                }`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="font-bold text-sm text-slate-900 dark:text-white truncate max-w-[180px]">
                    {o.name}
                  </span>
                  <Badge variant="warning">{o.verification_status}</Badge>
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

          {/* Review Decision Workspace */}
          {selectedOrg && (
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                        {selectedOrg.name}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Type: <span className="capitalize">{selectedOrg.organization_type.replace('_', ' ')}</span>
                        {selectedOrg.departments && ` • ${selectedOrg.departments.name}`}
                      </p>
                    </div>
                    <Badge variant="info">In Review</Badge>
                  </div>
                </div>

                {/* Form */}
                <form onSubmit={handleDecision} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                      Review Action <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={action}
                      onChange={(e) => setAction(e.target.value as 'verified' | 'changes_requested' | 'rejected' | 'under_review')}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    >
                      <option value="verified">Approve & Verify Organization (verified)</option>
                      <option value="under_review">Mark Under Official Investigation (under_review)</option>
                      <option value="changes_requested">Request Additional Documents / Changes (changes_requested)</option>
                      <option value="rejected">Reject Application (rejected)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                      Applicant-Visible Comment
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Comment visible to the applicant on their status tracking timeline..."
                      value={publicNote}
                      onChange={(e) => setPublicNote(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                      Private Internal Reviewer Note (Confidential)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Confidential notes visible only to university administrators and reviewers..."
                      value={internalNote}
                      onChange={(e) => setInternalNote(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  {statusMessage && (
                    <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 text-xs font-medium">
                      {statusMessage}
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    <Button
                      type="submit"
                      variant={action === 'verified' ? 'primary' : action === 'rejected' ? 'danger' : 'secondary'}
                      size="lg"
                      isLoading={submitting}
                    >
                      <Send className="w-4 h-4 mr-1.5" />
                      Submit Review Decision
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
