'use client'

import React, { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { ArrowLeft, CheckCircle2, FileText, Calendar, Download, Check, Clock, XCircle, AlertCircle, Upload, Receipt, ShieldCheck } from 'lucide-react'
import { apiFetch } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { Button } from '@/frontend/components/ui/button'
import { StatusBadge } from '@/frontend/components/ui/StatusBadge'
import { Input } from '@/frontend/components/ui/input'
import { campusDateKey, campusToIso, formatCampusDateTime, formatFloor, type RequestStatus } from '@/shared/booking/utils'

interface RequestDetail {
  id: string
  request_code: string
  applicant_user_id: string
  booking_mode: 'individual' | 'organization'
  event_title: string
  purpose: string
  expected_attendees: number
  start_at: string
  end_at: string
  setup_notes: string | null
  requested_facilities?: { name: string; quantity?: number }[]
  status: RequestStatus
  current_step_order: number
  final_decision_note: string | null
  payment_status?: 'not_required' | 'pending_upload' | 'submitted' | 'verified'
  payment_challan_no?: string | null
  payment_amount?: string | number | null
  payment_receipt_filename?: string | null
  payment_submitted_at?: string | null
  security_notified_at?: string | null
  applicant_contact_snapshot: { full_name?: string; email?: string; student_or_staff_id?: string } | null
  workflow_snapshot: {
    workflow_name?: string
    notify_security_on_approval?: boolean
    steps?: {
      step_order: number
      step_name: string
      approver_role_key?: string
      requires_payment_receipt?: boolean
    }[]
  } | null
  room_owner_snapshot: { unit_name?: string } | null
  organization_snapshot: { name: string; applicant_org_role?: string } | null
  rooms: { name: string; room_code: string; building: string; floor: string; capacity: number } | null
}

interface TimelineAction {
  id: string
  action: string
  step_order: number
  public_comment: string | null
  internal_note?: string | null
  created_at: string
  actor_id: string
  actor_name?: string | null
}

interface DocRecord {
  id: string
  document_type: string
  template_version: number
  version: number
  file_hash: string
  generated_at: string
  downloadUrl: string
}

const ACTION_LABEL: Record<string, string> = {
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
  changes_requested: 'Changes requested',
  resubmitted: 'Resubmitted',
  cancelled: 'Cancelled',
}

const textareaClass =
  'w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-slate-900 dark:text-slate-100 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]'

function RequestDetailContent() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const justSubmitted = searchParams.get('submitted') === '1'
  const id = params.id
  const { user, hasAdminAccess } = useAuth()

  const [req, setReq] = useState<RequestDetail | null>(null)
  const [actions, setActions] = useState<TimelineAction[]>([])
  const [documents, setDocuments] = useState<DocRecord[]>([])
  const [canAct, setCanAct] = useState(false)
  const [isApplicant, setIsApplicant] = useState(false)
  const [isApprover, setIsApprover] = useState(false)
  const [loading, setLoading] = useState(true)

  const [comment, setComment] = useState('')
  const [internalNote, setInternalNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ type: 'error' | 'ok'; text: string } | null>(null)

  const [editTitle, setEditTitle] = useState('')
  const [editPurpose, setEditPurpose] = useState('')
  const [editAttendees, setEditAttendees] = useState('')
  const [editSetup, setEditSetup] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editStartTime, setEditStartTime] = useState('')
  const [editEndTime, setEditEndTime] = useState('')

  const [challanNumber, setChallanNumber] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [uploadingReceipt, setUploadingReceipt] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{
        request: RequestDetail
        actions: TimelineAction[]
        documents: DocRecord[]
        canAct: boolean
        isApplicant: boolean
        isApprover: boolean
      }>(`/api/booking-requests/${id}`)

      const row = res.request
      setReq(row)
      setActions(res.actions ?? [])
      setDocuments(res.documents ?? [])
      setCanAct(res.canAct === true)
      setIsApplicant(res.isApplicant)
      setIsApprover(res.isApprover)

      setEditTitle(row.event_title)
      setEditPurpose(row.purpose)
      setEditAttendees(String(row.expected_attendees))
      setEditSetup(row.setup_notes ?? '')
      setEditDate(campusDateKey(row.start_at))

      const fmtTime = (iso: string) => {
        const parts = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Dhaka',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).formatToParts(new Date(iso))
        return `${parts.find((p) => p.type === 'hour')?.value ?? '09'}:${parts.find((p) => p.type === 'minute')?.value ?? '00'}`
      }
      setEditStartTime(fmtTime(row.start_at))
      setEditEndTime(fmtTime(row.end_at))
    } catch {
      setReq(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(t)
  }, [load])

  const decide = async (decision: 'approve' | 'reject' | 'return', okText: string) => {
    setBusy(true)
    setMessage(null)
    try {
      await apiFetch(`/api/booking-requests/${id}/approvals`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          comment: comment || null,
          internalNote: internalNote || null,
        }),
      })
      setMessage({ type: 'ok', text: okText })
      setComment('')
      setInternalNote('')
      await load()
    } catch (err: unknown) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Action failed' })
    } finally {
      setBusy(false)
    }
  }

  const resubmit = async () => {
    setBusy(true)
    setMessage(null)
    try {
      await apiFetch(`/api/booking-requests/${id}/resubmit`, {
        method: 'POST',
        body: JSON.stringify({
          eventTitle: editTitle,
          purpose: editPurpose,
          attendees: Number(editAttendees),
          setupNotes: editSetup || null,
          startAt: editDate && editStartTime ? campusToIso(editDate, editStartTime) : null,
          endAt: editDate && editEndTime ? campusToIso(editDate, editEndTime) : null,
        }),
      })
      setMessage({ type: 'ok', text: 'Resubmitted for review' })
      await load()
    } catch (err: unknown) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Resubmission failed' })
    } finally {
      setBusy(false)
    }
  }

  const cancelRequest = async () => {
    if (!window.confirm('Cancel this request?')) return
    setBusy(true)
    setMessage(null)
    try {
      await apiFetch(`/api/booking-requests/${id}/cancel`, { method: 'POST', body: JSON.stringify({}) })
      setMessage({ type: 'ok', text: 'Request cancelled' })
      await load()
    } catch (err: unknown) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Cancellation failed' })
    } finally {
      setBusy(false)
    }
  }

  const generateOfficialPdf = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const res = await apiFetch<{ downloadUrl: string }>(`/api/booking-requests/${id}/generate-application`, {
        method: 'POST',
      })
      await load()
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer')
    } catch (err: unknown) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to generate PDF' })
    } finally {
      setBusy(false)
    }
  }

  const uploadPaymentReceipt = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!challanNumber.trim() || !receiptFile) {
      setMessage({ type: 'error', text: 'Please enter the bank challan number and attach your bank deposit receipt.' })
      return
    }
    setUploadingReceipt(true)
    setMessage(null)
    try {
      const formData = new FormData()
      formData.append('challanNumber', challanNumber.trim())
      if (paymentAmount.trim()) formData.append('amount', paymentAmount.trim())
      formData.append('receiptFile', receiptFile)

      const res = await fetch(`/api/booking-requests/${id}/payment-receipt`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      })
      const text = await res.text()
      const data = text ? JSON.parse(text) : {}
      if (!res.ok) {
        throw new Error(data?.error?.message || data?.message || 'Receipt upload failed.')
      }

      setChallanNumber('')
      setPaymentAmount('')
      setReceiptFile(null)
      setMessage({
        type: 'ok',
        text: 'Bank deposit receipt uploaded. Your request is now ready for venue in-charge approval.',
      })
      await load()
    } catch (err: unknown) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Receipt upload failed.' })
    } finally {
      setUploadingReceipt(false)
    }
  }

  if (loading) {
    return <div className="max-w-3xl mx-auto px-4 py-12"><div className="h-64 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" /></div>
  }

  if (!req) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Request not found</h1>
        <Link href="/my-requests" className="inline-block mt-4"><Button variant="outline" size="sm">My bookings</Button></Link>
      </div>
    )
  }

  const cancellable = isApplicant && ['draft', 'submitted', 'under_review', 'changes_requested', 'approved'].includes(req.status)
  const steps = req.workflow_snapshot?.steps ?? []

  return (
    <div className="min-h-screen bg-[var(--background)] py-8">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link href={isApplicant ? '/my-requests' : hasAdminAccess ? '/admin/approvals' : '/approvals'} className="inline-flex items-center text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0F3A60] dark:hover:text-[#60A5FA]">
          <ArrowLeft className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} /> Back
        </Link>

        {justSubmitted && (
          <div className="mt-4 flex items-center gap-2 p-3 rounded-lg bg-[var(--success-bg)] border border-[var(--success-border)] text-sm font-medium text-[var(--success)]">
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} /> Request submitted. It is not confirmed until approved.
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4">
          <div>
            <p className="font-mono-code text-xs text-slate-500">{req.request_code}</p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-1">{req.event_title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {req.status === 'approved' && (
              <a href={`/api/bookings/${req.id}/ics`} download={`${req.request_code}.ics`}>
                <Button variant="outline" size="sm">
                  <Calendar className="w-3.5 h-3.5 mr-1 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Calendar (.ics)
                </Button>
              </a>
            )}
            <Link href={`/requests/${req.id}/document`}>
              <Button variant="outline" size="sm">
                <FileText className="w-3.5 h-3.5 mr-1 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Print preview
              </Button>
            </Link>
            <Button variant="primary" size="sm" disabled={busy} onClick={generateOfficialPdf}>
              <Download className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} />
              {req.status === 'approved' ? 'Approval PDF' : 'Application PDF'}
            </Button>
            <StatusBadge status={req.status} />
          </div>
        </div>

        <div className="surface-card p-5 sm:p-6 mt-5">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
            {[
              ['Room', `${req.rooms?.name} (${req.rooms?.room_code})`],
              ['Location', `${req.rooms?.building}, ${formatFloor(req.rooms?.floor)}`],
              ['Starts', formatCampusDateTime(req.start_at)],
              ['Ends', formatCampusDateTime(req.end_at)],
              ['Attendees', String(req.expected_attendees)],
              ['Booked as', req.booking_mode === 'organization' ? `${req.organization_snapshot?.name ?? 'Organization'}${req.organization_snapshot?.applicant_org_role ? ` (${req.organization_snapshot.applicant_org_role})` : ''}` : 'Individual'],
              ['Applicant', `${req.applicant_contact_snapshot?.full_name ?? ''}${req.applicant_contact_snapshot?.student_or_staff_id ? ` · ${req.applicant_contact_snapshot.student_or_staff_id}` : ''}`],
              ['Reviewing unit', req.room_owner_snapshot?.unit_name ?? 'Unassigned'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{k}</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">{v}</dd>
              </div>
            ))}
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Purpose</dt>
              <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{req.purpose}</dd>
            </div>
            {req.requested_facilities && req.requested_facilities.length > 0 && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Requested facilities</dt>
                <dd className="text-slate-800 dark:text-slate-200 mt-0.5">
                  {req.requested_facilities.map((f) => f.name).join(', ')}
                </dd>
              </div>
            )}
            {req.setup_notes && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Setup</dt>
                <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{req.setup_notes}</dd>
              </div>
            )}
          </dl>

          {steps.length > 0 && (req.status === 'submitted' || req.status === 'under_review') && (
            <p className="mt-5 text-xs text-slate-500">
              {req.payment_status === 'pending_upload' ? (
                <span className="font-semibold text-[var(--warning)]">
                  Action required: Deposit fee at the bank and upload the bank receipt below to unlock Step{' '}
                  {Math.min(req.current_step_order, steps.length)} ({steps.find((s) => s.step_order === req.current_step_order)?.step_name ?? 'Venue Review'}).
                </span>
              ) : (
                <>
                  Step {Math.min(req.current_step_order, steps.length)} of {steps.length}:{' '}
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {steps.find((s) => s.step_order === req.current_step_order)?.step_name ?? 'Review'}
                  </span>
                </>
              )}
            </p>
          )}
          {req.final_decision_note && (
            <p className="mt-4 text-sm p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200">
              <span className="font-semibold">Decision note: </span>{req.final_decision_note}
            </p>
          )}
        </div>

        {message && (
          <p role={message.type === 'error' ? 'alert' : 'status'} className={`mt-4 text-sm font-medium ${message.type === 'error' ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
            {message.text}
          </p>
        )}

        {isApplicant && req.status === 'under_review' && req.payment_status === 'pending_upload' && (
          <section className="surface-card border-l-[3px] border-l-[var(--warning)] p-5 sm:p-6 mt-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning)] flex items-center justify-center shrink-0">
                <Receipt className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Upload Bank Deposit Receipt
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  DSW has approved Step 1. Deposit the venue fee at the university bank, then upload the stamped receipt to route your request to the Venue In-Charge.
                </p>
              </div>
            </div>

            <form onSubmit={uploadPaymentReceipt} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Bank Challan / Receipt No. *"
                  placeholder="e.g. RUET-BNK-2026-441"
                  required
                  value={challanNumber}
                  onChange={(e) => setChallanNumber(e.target.value)}
                />
                <Input
                  label="Deposited Amount (BDT, optional)"
                  type="number"
                  min={1}
                  placeholder="e.g. 5000"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="bank-receipt-file"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Bank Deposit Receipt (PDF, JPG, PNG) <span className="text-[var(--danger)]">*</span>
                </label>
                <input
                  id="bank-receipt-file"
                  type="file"
                  accept="application/pdf,image/png,image/jpeg"
                  required
                  onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-700 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-300 dark:file:border-slate-700 file:text-xs file:font-medium file:bg-[var(--surface-subtle)] file:text-slate-800 dark:file:text-slate-200 hover:file:bg-slate-200 dark:hover:file:bg-slate-700"
                />
              </div>

              <Button type="submit" variant="primary" size="md" isLoading={uploadingReceipt}>
                <Upload className="w-4 h-4 mr-1.5" strokeWidth={1.75} /> Submit Bank Receipt
              </Button>
            </form>
          </section>
        )}

        {(req.payment_challan_no || req.payment_receipt_filename) && (
          <section className="surface-card p-5 sm:p-6 mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" strokeWidth={1.75} />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Bank Deposit Receipt
                </h2>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                    req.payment_status === 'verified'
                      ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                      : 'bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] border-[var(--border)]'
                  }`}
                >
                  {req.payment_status === 'verified' ? 'Verified' : 'Submitted'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                Challan: <span className="font-mono-code font-semibold">{req.payment_challan_no}</span>
                {req.payment_amount ? ` · BDT ${req.payment_amount}` : ''}
                {req.payment_submitted_at ? ` · Uploaded ${formatCampusDateTime(req.payment_submitted_at)}` : ''}
              </p>
            </div>
            <a
              href={`/api/booking-requests/${req.id}/payment-receipt`}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0"
            >
              <Button variant="outline" size="sm">
                <Download className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} /> View Receipt
              </Button>
            </a>
          </section>
        )}

        {canAct && (
          <section className="surface-card p-5 sm:p-6 mt-5 border-[#1E5F9A] space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Your decision</h2>
            <div>
              <label htmlFor="decision-comment" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Applicant-visible comment (required for reject or return)
              </label>
              <textarea id="decision-comment" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Public reason or feedback for the applicant" className={textareaClass} maxLength={1000} />
            </div>
            <div>
              <label htmlFor="internal-note" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Private internal reviewer note (hidden from applicant)
              </label>
              <textarea id="internal-note" rows={2} value={internalNote} onChange={(e) => setInternalNote(e.target.value)} placeholder="Optional confidential note for university reviewers" className={textareaClass} maxLength={1000} />
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="primary" size="md" disabled={busy} onClick={() => decide('approve', 'Decision recorded')}>Approve</Button>
              <Button variant="outline" size="md" disabled={busy || !comment.trim()} onClick={() => decide('return', 'Returned to applicant')}>Return for changes</Button>
              <Button variant="danger" size="md" disabled={busy || !comment.trim()} onClick={() => decide('reject', 'Request rejected')}>Reject</Button>
            </div>
          </section>
        )}

        {isApplicant && req.status === 'changes_requested' && (
          <section className="surface-card p-5 sm:p-6 mt-5 border-[var(--warning-border)]">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Update and resubmit</h2>
            <div className="space-y-4">
              <Input label="Event title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
              <div className="space-y-1.5">
                <label htmlFor="edit-purpose" className="block text-xs font-medium text-slate-700 dark:text-slate-300">Purpose</label>
                <textarea id="edit-purpose" rows={3} value={editPurpose} onChange={(e) => setEditPurpose(e.target.value)} className={textareaClass} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="Date" type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
                <Input label="Start" type="time" value={editStartTime} onChange={(e) => setEditStartTime(e.target.value)} />
                <Input label="End" type="time" value={editEndTime} onChange={(e) => setEditEndTime(e.target.value)} />
              </div>
              <Input label="Expected attendees" type="number" min={1} value={editAttendees} onChange={(e) => setEditAttendees(e.target.value)} />
              <div className="space-y-1.5">
                <label htmlFor="edit-setup" className="block text-xs font-medium text-slate-700 dark:text-slate-300">Setup or equipment needs</label>
                <textarea id="edit-setup" rows={2} value={editSetup} onChange={(e) => setEditSetup(e.target.value)} className={textareaClass} />
              </div>
              <Button variant="primary" size="md" disabled={busy} onClick={resubmit}>Resubmit</Button>
            </div>
          </section>
        )}

        {documents.length > 0 && (
          <section className="surface-card p-5 sm:p-6 mt-5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">Generated official PDFs</h2>
            <ul className="divide-y divide-[var(--border)] text-xs">
              {documents.map((doc) => (
                <li key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white capitalize">
                      {doc.document_type.replace('_', ' ')} (v{doc.version})
                    </span>
                    <span className="text-slate-500 ml-2 tabular-nums">
                      Template v{doc.template_version} · {formatCampusDateTime(doc.generated_at)}
                    </span>
                  </div>
                  <a href={doc.downloadUrl} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      <Download className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} /> Download
                    </Button>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="surface-card p-5 sm:p-6 mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Approval &amp; booking timeline</h2>
            {req.workflow_snapshot?.workflow_name && (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {req.workflow_snapshot.workflow_name}
              </span>
            )}
          </div>

          {(() => {
            const orderedSteps = [...(steps.length > 0 ? steps : [{ step_order: 1, step_name: 'Unit Review' }])].sort(
              (a, b) => a.step_order - b.step_order
            )
            const submitActions = actions.filter((a) => a.action === 'submitted' || a.action === 'resubmitted')
            const latestSubmitted = submitActions[submitActions.length - 1]
            const firstSubmitted = actions.find((a) => a.action === 'submitted')
            const cancelAction = actions.find((a) => a.action === 'cancelled')
            const isTerminalNegative = req.status === 'rejected' || req.status === 'cancelled'
            const isActiveReview = req.status === 'submitted' || req.status === 'under_review'

            const lastResubmitIndex = actions.reduce(
              (idx, a, i) => (a.action === 'resubmitted' ? i : idx),
              -1
            )

            return (
              <ol className="relative border-l-2 border-[var(--border)] ml-3 space-y-5">
                {/* 1. Submission stage */}
                <li className="ml-6 relative">
                  <span
                    className={`absolute -left-[33px] top-0.5 w-4 h-4 rounded-full flex items-center justify-center ring-4 ring-[var(--surface)] ${
                      firstSubmitted
                        ? 'bg-[var(--success)] text-white'
                        : 'bg-[var(--surface)] border-2 border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {firstSubmitted && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                  </span>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Application submitted
                      {firstSubmitted?.actor_id === user?.id && (
                        <span className="ml-2 text-xs font-medium text-slate-500">you</span>
                      )}
                    </p>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                        firstSubmitted
                          ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                          : 'bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400 border-[var(--border)]'
                      }`}
                    >
                      {firstSubmitted ? 'Completed' : 'Draft'}
                    </span>
                  </div>
                  {firstSubmitted ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {firstSubmitted.actor_name ? `${firstSubmitted.actor_name} · ` : ''}
                      {formatCampusDateTime(firstSubmitted.created_at)}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 mt-0.5">Not submitted for review yet</p>
                  )}
                  {latestSubmitted && latestSubmitted.id !== firstSubmitted?.id && (
                    <p className="text-xs text-[#0F3A60] dark:text-[#60A5FA] mt-1 tabular-nums">
                      Resubmitted on {formatCampusDateTime(latestSubmitted.created_at)}
                    </p>
                  )}
                </li>

                {/* 2. Workflow review steps */}
                {orderedSteps.map((step) => {
                  const stepActions = actions.filter(
                    (a) =>
                      a.step_order === step.step_order &&
                      ['approved', 'rejected', 'changes_requested'].includes(a.action)
                  )
                  const actionsAfterResubmit = stepActions.filter(
                    (a) => actions.indexOf(a) > lastResubmitIndex
                  )
                  const approvedAct = actionsAfterResubmit.find((a) => a.action === 'approved')
                  const rejectedAct = actionsAfterResubmit.find((a) => a.action === 'rejected')
                  const returnedAct =
                    req.status === 'changes_requested'
                      ? actionsAfterResubmit.find((a) => a.action === 'changes_requested')
                      : undefined

                  let stepState: 'approved' | 'rejected' | 'returned' | 'current' | 'upcoming' | 'skipped' = 'upcoming'
                  if (approvedAct) {
                    stepState = 'approved'
                  } else if (rejectedAct) {
                    stepState = 'rejected'
                  } else if (returnedAct) {
                    stepState = 'returned'
                  } else if (isActiveReview && req.current_step_order === step.step_order) {
                    stepState = 'current'
                  } else if (req.status === 'approved' && step.step_order <= req.current_step_order) {
                    stepState = 'approved'
                  } else if (isTerminalNegative) {
                    stepState = 'skipped'
                  } else if (isActiveReview && step.step_order < req.current_step_order) {
                    stepState = 'approved'
                  }

                  const dotClass =
                    stepState === 'approved'
                      ? 'bg-[var(--success)] text-white'
                      : stepState === 'rejected'
                        ? 'bg-[var(--danger)] text-white'
                        : stepState === 'returned'
                          ? 'bg-[var(--warning)] text-white'
                          : stepState === 'current'
                            ? 'bg-[#0F3A60] dark:bg-[#1E5F9A] text-white'
                            : 'bg-[var(--surface)] border-2 border-slate-300 dark:border-slate-600 text-slate-400'

                  const badgeLabel =
                    stepState === 'approved'
                      ? 'Approved'
                      : stepState === 'rejected'
                        ? 'Rejected'
                        : stepState === 'returned'
                          ? 'Changes requested'
                          : stepState === 'current'
                            ? 'In review'
                            : stepState === 'skipped'
                              ? 'Skipped'
                              : 'Upcoming'

                  const badgeClass =
                    stepState === 'approved'
                      ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                      : stepState === 'rejected'
                        ? 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                        : stepState === 'returned'
                          ? 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]'
                          : stepState === 'current'
                            ? 'bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] border-[var(--border)]'
                            : 'bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400 border-[var(--border)]'

                  return (
                    <React.Fragment key={step.step_order}>
                    <li className="ml-6 relative">
                      <span
                        className={`absolute -left-[33px] top-0.5 w-4 h-4 rounded-full flex items-center justify-center ring-4 ring-[var(--surface)] ${dotClass}`}
                      >
                        {stepState === 'approved' && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                        {stepState === 'rejected' && <XCircle className="w-2.5 h-2.5" strokeWidth={2.5} />}
                        {stepState === 'returned' && <AlertCircle className="w-2.5 h-2.5" strokeWidth={2.5} />}
                        {stepState === 'current' && <Clock className="w-2.5 h-2.5" strokeWidth={2.5} />}
                      </span>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p
                          className={`text-sm font-semibold ${
                            stepState === 'upcoming' || stepState === 'skipped'
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          Step {step.step_order}: {step.step_name}
                        </p>
                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${badgeClass}`}>
                          {badgeLabel}
                        </span>
                      </div>

                      {stepActions.length > 0 ? (
                        <div className="mt-1.5 space-y-2">
                          {stepActions.map((a) => (
                            <div key={a.id} className="text-xs space-y-0.5">
                              <p className="text-slate-600 dark:text-slate-300 tabular-nums">
                                <span className="font-medium text-slate-800 dark:text-slate-200">
                                  {ACTION_LABEL[a.action] ?? a.action}
                                </span>
                                {a.actor_name && ` by ${a.actor_name}`}
                                {a.actor_id === user?.id && ' (you)'}
                                {' · '}
                                {formatCampusDateTime(a.created_at)}
                              </p>
                              {a.public_comment && (
                                <p className="text-sm text-slate-700 dark:text-slate-300">{a.public_comment}</p>
                              )}
                              {isApprover && a.internal_note && (
                                <p className="text-xs text-[var(--warning)] bg-[var(--warning-bg)] border border-[var(--warning-border)] px-2.5 py-1.5 rounded-lg mt-1">
                                  Internal note: {a.internal_note}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {stepState === 'current'
                            ? req.payment_status === 'pending_upload'
                              ? 'Waiting for applicant bank receipt upload before review'
                              : `Awaiting online review at Step ${step.step_order}`
                            : stepState === 'skipped'
                              ? 'Not reached'
                              : step.step_order > 1
                                ? `Queued after Step ${step.step_order - 1}`
                                : 'Queued for unit review'}
                        </p>
                      )}
                    </li>
                    {step.requires_payment_receipt && (
                      <li key={`${step.step_order}-payment`} className="ml-6 relative">
                        <span
                          className={`absolute -left-[33px] top-0.5 w-4 h-4 rounded-full flex items-center justify-center ring-4 ring-[var(--surface)] ${
                            req.payment_status === 'verified' || req.payment_status === 'submitted'
                              ? 'bg-[var(--success)] text-white'
                              : req.payment_status === 'pending_upload'
                                ? 'bg-[var(--warning)] text-white'
                                : 'bg-[var(--surface)] border-2 border-slate-300 dark:border-slate-600 text-slate-400'
                          }`}
                        >
                          {(req.payment_status === 'verified' || req.payment_status === 'submitted') && (
                            <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                          )}
                          {req.payment_status === 'pending_upload' && (
                            <AlertCircle className="w-2.5 h-2.5" strokeWidth={2.5} />
                          )}
                        </span>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p
                            className={`text-sm font-semibold ${
                              req.payment_status === 'not_required'
                                ? 'text-slate-500 dark:text-slate-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            Bank Deposit &amp; Receipt Upload
                          </p>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                              req.payment_status === 'verified'
                                ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                                : req.payment_status === 'submitted'
                                  ? 'bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] border-[var(--border)]'
                                  : req.payment_status === 'pending_upload'
                                    ? 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]'
                                    : 'bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400 border-[var(--border)]'
                            }`}
                          >
                            {req.payment_status === 'verified'
                              ? 'Verified'
                              : req.payment_status === 'submitted'
                                ? 'Submitted'
                                : req.payment_status === 'pending_upload'
                                  ? 'Action required'
                                  : 'Upcoming'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {req.payment_status === 'pending_upload'
                            ? 'Deposit fee at the university bank and upload the receipt above to continue.'
                            : req.payment_status === 'submitted' || req.payment_status === 'verified'
                              ? `Challan #${req.payment_challan_no || '—'}${req.payment_submitted_at ? ` · Uploaded ${formatCampusDateTime(req.payment_submitted_at)}` : ''}`
                              : `Required after Step ${step.step_order} (${step.step_name}) is approved`}
                        </p>
                      </li>
                    )}
                    </React.Fragment>
                  )
                })}

                {/* 3. Final booking confirmation stage */}
                <li className="ml-6 relative">
                  <span
                    className={`absolute -left-[33px] top-0.5 w-4 h-4 rounded-full flex items-center justify-center ring-4 ring-[var(--surface)] ${
                      req.status === 'approved'
                        ? 'bg-[var(--success)] text-white'
                        : req.status === 'rejected'
                          ? 'bg-[var(--danger)] text-white'
                          : 'bg-[var(--surface)] border-2 border-slate-300 dark:border-slate-600 text-slate-400'
                    }`}
                  >
                    {req.status === 'approved' && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                    {req.status === 'rejected' && <XCircle className="w-2.5 h-2.5" strokeWidth={2.5} />}
                  </span>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`text-sm font-semibold ${
                        req.status === 'approved'
                          ? 'text-[var(--success)]'
                          : req.status === 'rejected'
                            ? 'text-[var(--danger)]'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Final booking confirmation
                    </p>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                        req.status === 'approved'
                          ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                          : req.status === 'rejected'
                            ? 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                            : 'bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400 border-[var(--border)]'
                      }`}
                    >
                      {req.status === 'approved'
                        ? 'Confirmed'
                        : req.status === 'rejected'
                          ? 'Closed (Rejected)'
                          : req.status === 'cancelled'
                            ? 'Cancelled'
                            : 'Pending'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {req.status === 'approved'
                      ? req.workflow_snapshot?.notify_security_on_approval
                        ? `Confirmed online · RUET Security Office automatically notified${req.security_notified_at ? ` (${formatCampusDateTime(req.security_notified_at)})` : ''}.`
                        : 'Reservation officially confirmed online — no physical signature required.'
                      : req.status === 'cancelled'
                        ? `Cancelled${cancelAction ? ` on ${formatCampusDateTime(cancelAction.created_at)}` : ''}`
                        : req.status === 'rejected'
                          ? 'Request was not approved.'
                          : req.workflow_snapshot?.notify_security_on_approval
                            ? 'Confirmed automatically after final approval; Security Office copy sent online.'
                            : 'Automatically confirmed once all review steps are approved.'}
                  </p>
                  {req.status === 'approved' && req.workflow_snapshot?.notify_security_on_approval && (
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--success)] mt-1">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>Security Office notified electronically — no paper submission required</span>
                    </p>
                  )}
                </li>
              </ol>
            )
          })()}
        </section>

        {cancellable && (
          <div className="mt-5 flex justify-end">
            <Button variant="danger" size="sm" disabled={busy} onClick={cancelRequest}>
              Cancel request
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function RequestDetailPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-12"><div className="h-64 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" /></div>}>
      <RequestDetailContent />
    </Suspense>
  )
}
