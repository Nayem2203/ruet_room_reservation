'use client'

import React, { useEffect, useState, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import {
  CheckCircle2,
  XCircle,
  ArrowLeft,
  MessageSquare
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface OrgRequestDetails {
  id: string
  name: string
  slug: string
  organization_type: string
  verification_status: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'verified' | 'rejected' | 'suspended'
  description: string | null
  submitted_by: string
  rejection_reason: string | null
  created_at: string
  updated_at: string
}

interface ReviewEvent {
  id: string
  action: string
  public_note: string | null
  created_at: string
}

function OrganizationRequestTrackerContent() {
  const params = useParams()
  const router = useRouter()
  const orgId = params.id as string

  const [org, setOrg] = useState<OrgRequestDetails | null>(null)
  const [reviews, setReviews] = useState<ReviewEvent[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchTracker = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      // Fetch organization request
      const { data: orgData, error } = await supabase
        .from('organizations')
        .select('*')
        .eq('id', orgId)
        .single()

      if (orgData && !error) {
        setOrg(orgData as unknown as OrgRequestDetails)
      }

      // Fetch public review audit events
      const { data: reviewData } = await supabase
        .from('organization_registration_reviews')
        .select('id, action, public_note, created_at')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false })

      if (reviewData) {
        setReviews(reviewData)
      }

      setLoading(false)
    }

    if (orgId) {
      fetchTracker()
    }
  }, [orgId, router])

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="inline-block animate-spin w-8 h-8 border-4 border-[#1D4ED8] border-t-transparent rounded-full mb-3" />
        <p className="text-sm text-slate-500">Loading application status...</p>
      </div>
    )
  }

  if (!org) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Application Not Found</h2>
        <p className="text-xs text-slate-500 mb-4">The requested organization verification record could not be found.</p>
        <Link href="/organizations">
          <Button variant="outline" size="sm">Back to Organizations</Button>
        </Link>
      </div>
    )
  }

  const steps = [
    { key: 'submitted', label: 'Submitted' },
    { key: 'under_review', label: 'Under Review' },
    { key: 'decision', label: org.verification_status === 'rejected' ? 'Rejected' : org.verification_status === 'changes_requested' ? 'Changes Needed' : 'Verified' },
  ]

  const getStepState = (stepIndex: number) => {
    if (org.verification_status === 'verified') return 'completed'
    if (org.verification_status === 'rejected' && stepIndex === 2) return 'rejected'
    if (org.verification_status === 'changes_requested' && stepIndex === 2) return 'warning'
    if (org.verification_status === 'under_review') {
      if (stepIndex <= 1) return 'completed'
      return 'pending'
    }
    if (org.verification_status === 'submitted') {
      if (stepIndex === 0) return 'completed'
      return 'pending'
    }
    return 'pending'
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <Link href="/profile" className="inline-flex items-center text-xs text-slate-500 hover:text-slate-800 mb-6">
        <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to My Profile
      </Link>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-6 mb-8">
          <div>
            <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {org.organization_type.replace('_', ' ')}
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
              {org.name}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Application ID: <span className="font-mono">{org.id.slice(0, 8)}</span> • Submitted {new Date(org.created_at).toLocaleDateString()}
            </p>
          </div>

          <div>
            {org.verification_status === 'verified' && <Badge variant="success">Verified Organization</Badge>}
            {org.verification_status === 'submitted' && <Badge variant="warning">Submitted - Awaiting Assignment</Badge>}
            {org.verification_status === 'under_review' && <Badge variant="info">Under Official Review</Badge>}
            {org.verification_status === 'changes_requested' && <Badge variant="warning">Action Required: Changes Requested</Badge>}
            {org.verification_status === 'rejected' && <Badge variant="danger">Application Rejected</Badge>}
          </div>
        </div>

        {/* Visual Progress Stepper */}
        <div className="mb-8 p-6 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
          <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide mb-6">
            Verification Lifecycle Tracker
          </h3>

          <div className="flex items-center justify-between max-w-lg mx-auto relative">
            <div className="absolute top-4 left-6 right-6 h-0.5 bg-slate-200 dark:bg-slate-700 -z-0" />

            {steps.map((st, i) => {
              const state = getStepState(i)
              return (
                <div key={st.key} className="flex flex-col items-center relative z-10">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      state === 'completed'
                        ? 'bg-emerald-600 text-white'
                        : state === 'rejected'
                        ? 'bg-red-600 text-white'
                        : state === 'warning'
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {state === 'completed' ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : state === 'rejected' ? (
                      <XCircle className="w-5 h-5" />
                    ) : (
                      i + 1
                    )}
                  </div>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-2">
                    {st.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Rejection / Changes Callout */}
        {org.verification_status === 'rejected' && org.rejection_reason && (
          <div className="mb-8 p-4 rounded-xl bg-red-50 text-red-800 border border-red-200 text-xs">
            <strong className="block mb-1 font-bold">Official Rejection Notice:</strong>
            {org.rejection_reason}
          </div>
        )}

        {/* Public Review Timeline */}
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center">
            <MessageSquare className="w-4 h-4 mr-2 text-[#1D4ED8]" /> Communication & Review Timeline
          </h3>

          {reviews.length === 0 ? (
            <p className="text-xs text-slate-500 italic">No public review updates yet.</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-slate-900 dark:text-white capitalize">
                      Action: {rev.action.replace('_', ' ')}
                    </span>
                    <span className="text-slate-400">
                      {new Date(rev.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">
                    {rev.public_note || 'Status updated by university reviewer.'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function OrganizationRequestTrackerPage() {
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-slate-500">Loading tracking information...</div>}>
      <OrganizationRequestTrackerContent />
    </Suspense>
  )
}
