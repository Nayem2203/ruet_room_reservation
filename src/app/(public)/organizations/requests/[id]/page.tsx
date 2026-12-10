'use client'

import React, { useEffect, useState, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { apiFetch } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import {
  CheckCircle2,
  XCircle,
  ArrowLeft,
  MessageSquare,
  FileText,
  Download,
  Upload,
} from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface OrgRequestDetails {
  id: string
  name: string
  slug: string
  organization_type: string
  verification_status:
    | 'draft'
    | 'submitted'
    | 'under_review'
    | 'changes_requested'
    | 'verified'
    | 'rejected'
    | 'suspended'
  description: string | null
  official_contact_email: string | null
  website_url: string | null
  submitted_by: string
  rejection_reason: string | null
  created_at: string
  updated_at: string
}

interface ReviewEvent {
  id: string
  action: string
  public_note: string | null
  internal_note?: string | null
  created_at: string
}

interface VerificationDoc {
  id: string
  document_type: string
  original_filename: string
  mime_type: string
  size_bytes: number
  review_status: string
  created_at: string
  downloadUrl: string
}

function OrganizationRequestTrackerContent() {
  const params = useParams()
  const router = useRouter()
  const orgId = params.id as string
  const { user, isLoaded } = useAuth()

  const [org, setOrg] = useState<OrgRequestDetails | null>(null)
  const [reviews, setReviews] = useState<ReviewEvent[]>([])
  const [documents, setDocuments] = useState<VerificationDoc[]>([])
  const [isReviewer, setIsReviewer] = useState(false)
  const [isApplicant, setIsApplicant] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  // Resubmission form state (when changes_requested)
  const [description, setDescription] = useState('')
  const [officialEmail, setOfficialEmail] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [note, setNote] = useState('')
  const [docType, setDocType] = useState('recognition_letter')
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [resubmitMsg, setResubmitMsg] = useState<string | null>(null)
  const [resubmitErr, setResubmitErr] = useState<string | null>(null)

  useEffect(() => {
    if (isLoaded && !user) {
      router.push(`/login?next=/organizations/requests/${orgId}`)
    }
  }, [isLoaded, user, router, orgId])

  useEffect(() => {
    if (!user || !orgId) return
    let ignore = false
    const fetchTracker = async () => {
      setLoading(true)
      try {
        const res = await apiFetch<{
          organization: OrgRequestDetails
          reviews: ReviewEvent[]
          documents: VerificationDoc[]
          isReviewer: boolean
          isApplicant: boolean
        }>(`/api/organizations/requests/${encodeURIComponent(orgId)}`)

        if (!ignore) {
          setOrg(res.organization)
          setReviews(res.reviews || [])
          setDocuments(res.documents || [])
          setIsReviewer(Boolean(res.isReviewer))
          setIsApplicant(Boolean(res.isApplicant))
          setDescription(res.organization.description || '')
          setOfficialEmail(res.organization.official_contact_email || '')
          setWebsiteUrl(res.organization.website_url || '')
        }
      } catch {
        if (!ignore) setOrg(null)
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    fetchTracker()
    return () => {
      ignore = true
    }
  }, [orgId, user, refreshKey])

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!org) return
    setSubmitting(true)
    setResubmitMsg(null)
    setResubmitErr(null)

    try {
      const formData = new FormData()
      formData.append('description', description.trim())
      formData.append('officialContactEmail', officialEmail.trim())
      formData.append('websiteUrl', websiteUrl.trim())
      if (note.trim()) formData.append('note', note.trim())
      formData.append('documentType', docType)
      if (evidenceFile) formData.append('evidenceFile', evidenceFile)

      const res = await fetch(`/api/organizations/requests/${org.id}/resubmit`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      })
      const text = await res.text()
      const data = text ? JSON.parse(text) : {}
      if (!res.ok) {
        throw new Error(data?.error?.message || 'Resubmission failed.')
      }

      setResubmitMsg('Application updated and resubmitted for official review.')
      setNote('')
      setEvidenceFile(null)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setResubmitErr(err instanceof Error ? err.message : 'Resubmission failed.')
    } finally {
      setSubmitting(false)
    }
  }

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
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          Application Not Found
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          The requested organization verification record could not be found or you do not have access.
        </p>
        <Link href="/organizations">
          <Button variant="outline" size="sm">
            Back to Organizations
          </Button>
        </Link>
      </div>
    )
  }

  const steps = [
    { key: 'submitted', label: 'Submitted' },
    { key: 'under_review', label: 'Under Review' },
    {
      key: 'decision',
      label:
        org.verification_status === 'rejected'
          ? 'Rejected'
          : org.verification_status === 'changes_requested'
          ? 'Changes Needed'
          : 'Verified',
    },
  ]

  const getStepState = (stepIndex: number) => {
    if (org.verification_status === 'verified') return 'completed'
    if (org.verification_status === 'rejected' && stepIndex === 2) return 'rejected'
    if (org.verification_status === 'changes_requested' && stepIndex === 2) return 'warning'
    if (org.verification_status === 'under_review') {
      return stepIndex <= 1 ? 'completed' : 'pending'
    }
    if (org.verification_status === 'submitted') {
      return stepIndex === 0 ? 'completed' : 'pending'
    }
    return 'pending'
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <Link
        href="/profile"
        className="inline-flex items-center text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to My Profile
      </Link>

      <div className="surface-card p-6 sm:p-7 mb-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-6">
          <div>
            <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {org.organization_type.replace('_', ' ')}
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-2">{org.name}</h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Application ID: <span className="font-mono">{org.id.slice(0, 8)}</span> • Submitted{' '}
              {new Date(org.created_at).toLocaleDateString()}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {org.verification_status === 'verified' && (
              <>
                <Badge variant="success">Verified Organization</Badge>
                <Link href={`/organizations/${org.slug}`}>
                  <Button variant="outline" size="sm" className="text-xs">
                    Open Club Page
                  </Button>
                </Link>
              </>
            )}
            {org.verification_status === 'submitted' && (
              <Badge variant="warning">Submitted - Awaiting Assignment</Badge>
            )}
            {org.verification_status === 'under_review' && (
              <Badge variant="info">Under Official Review</Badge>
            )}
            {org.verification_status === 'changes_requested' && (
              <Badge variant="warning">Action Required: Changes Requested</Badge>
            )}
            {org.verification_status === 'rejected' && (
              <Badge variant="danger">Application Rejected</Badge>
            )}
            {org.verification_status === 'suspended' && (
              <Badge variant="danger">Suspended</Badge>
            )}
          </div>
        </div>

        {/* Visual Progress Stepper */}
        <div className="p-5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-5">
            Verification lifecycle tracker
          </h3>

          <div className="flex items-center justify-between max-w-lg mx-auto relative">
            <div className="absolute top-4 left-6 right-6 h-0.5 bg-slate-200 dark:bg-slate-700 -z-0" />

            {steps.map((st, i) => {
              const state = getStepState(i)
              return (
                <div key={st.key} className="flex flex-col items-center relative z-10">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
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

        {/* Rejection Notice */}
        {org.verification_status === 'rejected' && org.rejection_reason && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-800 text-xs">
            <strong className="block mb-1 font-bold">Official Rejection Notice:</strong>
            {org.rejection_reason}
          </div>
        )}

        {/* Uploaded Verification Documents */}
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center">
            <FileText className="w-4 h-4 mr-2 text-[#1D4ED8]" /> Uploaded Recognition Evidence
          </h3>
          {documents.length === 0 ? (
            <p className="text-xs text-slate-500">No verification documents uploaded yet.</p>
          ) : (
            <div className="space-y-2">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {doc.original_filename}
                    </div>
                    <div className="text-slate-500">
                      {doc.document_type.replace('_', ' ')} • {(doc.size_bytes / 1024).toFixed(1)} KB • Status:{' '}
                      <span className="font-semibold capitalize">{doc.review_status}</span>
                    </div>
                  </div>
                  <a
                    href={doc.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold"
                  >
                    <Download className="w-3.5 h-3.5 mr-1.5" /> View File
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Resubmission Form (Applicant + changes_requested only) */}
        {isApplicant && org.verification_status === 'changes_requested' && (
          <form
            onSubmit={handleResubmit}
            className="p-5 rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center">
              <Upload className="w-4 h-4 mr-2 text-amber-600" />
              Resubmit Registration &amp; Upload Updated Evidence
            </h3>
            {resubmitErr && <p className="text-xs text-red-600 font-semibold">{resubmitErr}</p>}
            {resubmitMsg && <p className="text-xs text-emerald-600 font-semibold">{resubmitMsg}</p>}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Updated Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Official Email
                </label>
                <input
                  type="email"
                  value={officialEmail}
                  onChange={(e) => setOfficialEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Website URL
                </label>
                <input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Document Type
                </label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="recognition_letter">Recognition Letter</option>
                  <option value="committee_list">Committee List</option>
                  <option value="advisor_endorsement">Advisor Endorsement</option>
                  <option value="authorization_letter">Department Authorization</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  New Evidence File (PDF/PNG/JPG)
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 dark:text-slate-300"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Response Note to Reviewer
              </label>
              <input
                type="text"
                placeholder="Explain what changes or documents were updated..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <Button type="submit" variant="primary" size="md" isLoading={submitting}>
              Resubmit for Verification
            </Button>
          </form>
        )}

        {/* Review Timeline */}
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center">
            <MessageSquare className="w-4 h-4 mr-2 text-[#1D4ED8]" /> Communication &amp; Review Timeline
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
                  {isReviewer && rev.internal_note && (
                    <div className="mt-2 p-2 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                      <strong>Internal Reviewer Note:</strong> {rev.internal_note}
                    </div>
                  )}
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
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-slate-500">
          Loading tracking information...
        </div>
      }
    >
      <OrganizationRequestTrackerContent />
    </Suspense>
  )
}
