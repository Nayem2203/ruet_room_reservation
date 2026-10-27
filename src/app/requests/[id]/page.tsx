'use client'

import React, { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { ArrowLeft, CheckCircle2, FileText, Calendar } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { callRpc } from '@/lib/supabase/rpc'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { STATUS_META, formatCampusDateTime, type RequestStatus } from '@/lib/booking/utils'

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
  status: RequestStatus
  current_step_order: number
  final_decision_note: string | null
  applicant_contact_snapshot: { full_name?: string; email?: string; student_or_staff_id?: string } | null
  workflow_snapshot: { workflow_name?: string; steps?: { step_order: number; step_name: string }[] } | null
  room_owner_snapshot: { unit_name?: string } | null
  organization_snapshot: { name: string } | null
  rooms: { name: string; room_code: string; building: string; floor: string; capacity: number } | null
}

interface TimelineAction {
  id: string
  action: string
  step_order: number
  public_comment: string | null
  created_at: string
  actor_id: string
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
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-300/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]'

function RequestDetailContent() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const justSubmitted = searchParams.get('submitted') === '1'
  const id = params.id

  const [req, setReq] = useState<RequestDetail | null>(null)
  const [actions, setActions] = useState<TimelineAction[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [canAct, setCanAct] = useState(false)
  const [loading, setLoading] = useState(true)

  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ type: 'error' | 'ok'; text: string } | null>(null)

  const [editTitle, setEditTitle] = useState('')
  const [editPurpose, setEditPurpose] = useState('')
  const [editAttendees, setEditAttendees] = useState('')
  const [editSetup, setEditSetup] = useState('')

  const load = useCallback(async () => {
    const supabase = createClient()
    const { data: auth } = await supabase.auth.getUser()
    setUserId(auth.user?.id ?? null)

    const { data } = await supabase
      .from('booking_requests')
      .select('*, rooms(name, room_code, building, floor, capacity)')
      .eq('id', id)
      .maybeSingle()

    if (!data) {
      setReq(null)
      setLoading(false)
      return
    }
    const row = data as unknown as RequestDetail
    setReq(row)
    setEditTitle(row.event_title)
    setEditPurpose(row.purpose)
    setEditAttendees(String(row.expected_attendees))
    setEditSetup(row.setup_notes ?? '')

    const [timeline, can] = await Promise.all([
      supabase.from('approval_actions').select('id, action, step_order, public_comment, created_at, actor_id').eq('booking_request_id', id).order('created_at', { ascending: true }),
      callRpc<boolean>('can_act_on_request', { p_request_id: id }),
    ])
    setActions((timeline.data ?? []) as unknown as TimelineAction[])
    setCanAct(can.data === true)
    setLoading(false)
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const run = async (fn: string, args: Record<string, unknown>, okText: string) => {
    setBusy(true)
    setMessage(null)
    const { error } = await callRpc(fn, args)
    setBusy(false)
    if (error) {
      setMessage({ type: 'error', text: error.message })
      return
    }
    setMessage({ type: 'ok', text: okText })
    setComment('')
    await load()
  }

  if (loading) {
    return <div className="max-w-3xl mx-auto px-4 py-16"><div className="h-64 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" /></div>
  }

  if (!req) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Request not found</h1>
        <Link href="/my-requests" className="inline-block mt-4"><Button variant="outline" size="sm">My bookings</Button></Link>
      </div>
    )
  }

  const isApplicant = userId === req.applicant_user_id
  const meta = STATUS_META[req.status]
  const cancellable = isApplicant && ['submitted', 'under_review', 'changes_requested', 'approved'].includes(req.status)
  const steps = req.workflow_snapshot?.steps ?? []

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link href={isApplicant ? '/my-requests' : '/approvals'} className="inline-flex items-center text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8]">
          <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back
        </Link>

        {justSubmitted && (
          <div className="mt-4 flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm font-medium text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" /> Request submitted. It is not approved yet.
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4">
          <div>
            <p className="font-mono text-xs text-slate-500">{req.request_code}</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1">{req.event_title}</h1>
          </div>
          <div className="flex items-center gap-2">
            {req.status === 'approved' && (
              <a href={`/api/bookings/${req.id}/ics`} download={`${req.request_code}.ics`}>
                <Button variant="outline" size="sm" className="text-xs">
                  <Calendar className="w-3.5 h-3.5 mr-1 text-[#0F766E]" /> Calendar (.ics)
                </Button>
              </a>
            )}
            <Link href={`/requests/${req.id}/document`}>
              <Button variant="outline" size="sm" className="text-xs">
                <FileText className="w-3.5 h-3.5 mr-1 text-[#1D4ED8]" /> Official Slip
              </Button>
            </Link>
            <Badge variant={meta.variant} icon={false}>{meta.label}</Badge>
          </div>

        </div>

        <div className="glass-card rounded-2xl p-6 mt-5 border border-slate-200/80 dark:border-slate-800">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
            {[
              ['Room', `${req.rooms?.name} (${req.rooms?.room_code})`],
              ['Location', `${req.rooms?.building}, ${req.rooms?.floor} floor`],
              ['Starts', formatCampusDateTime(req.start_at)],
              ['Ends', formatCampusDateTime(req.end_at)],
              ['Attendees', String(req.expected_attendees)],
              ['Booked as', req.booking_mode === 'organization' ? req.organization_snapshot?.name ?? 'Organization' : 'Individual'],
              ['Applicant', `${req.applicant_contact_snapshot?.full_name ?? ''}${req.applicant_contact_snapshot?.student_or_staff_id ? ` · ${req.applicant_contact_snapshot.student_or_staff_id}` : ''}`],
              ['Reviewing unit', req.room_owner_snapshot?.unit_name ?? '—'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">{k}</dt>
                <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">{v}</dd>
              </div>
            ))}
            <div className="sm:col-span-2">
              <dt className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">Purpose</dt>
              <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{req.purpose}</dd>
            </div>
            {req.setup_notes && (
              <div className="sm:col-span-2">
                <dt className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">Setup</dt>
                <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{req.setup_notes}</dd>
              </div>
            )}
          </dl>

          {steps.length > 0 && (req.status === 'submitted' || req.status === 'under_review') && (
            <p className="mt-5 text-xs text-slate-500">
              Step {Math.min(req.current_step_order, steps.length)} of {steps.length}:{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {steps.find((s) => s.step_order === req.current_step_order)?.step_name ?? 'Review'}
              </span>
            </p>
          )}
          {req.final_decision_note && (
            <p className="mt-4 text-sm p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200">
              <span className="font-semibold">Note: </span>{req.final_decision_note}
            </p>
          )}
        </div>

        {message && (
          <p role={message.type === 'error' ? 'alert' : 'status'} className={`mt-4 text-sm font-medium ${message.type === 'error' ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
            {message.text}
          </p>
        )}

        {canAct && (
          <section className="glass-card rounded-2xl p-6 mt-5 border-2 border-[#1D4ED8]/30">
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">Your decision</h2>
            <label htmlFor="decision-comment" className="sr-only">Comment</label>
            <textarea id="decision-comment" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comment (required to reject or return)" className={textareaClass} maxLength={1000} />
            <div className="flex flex-wrap gap-2 mt-3">
              <Button variant="primary" size="md" disabled={busy} onClick={() => run('decide_booking_request', { p_request_id: req.id, p_decision: 'approve', p_comment: comment || null }, 'Decision recorded')}>Approve</Button>
              <Button variant="outline" size="md" disabled={busy || !comment.trim()} onClick={() => run('decide_booking_request', { p_request_id: req.id, p_decision: 'return', p_comment: comment }, 'Returned to applicant')}>Return for changes</Button>
              <Button variant="danger" size="md" disabled={busy || !comment.trim()} onClick={() => run('decide_booking_request', { p_request_id: req.id, p_decision: 'reject', p_comment: comment }, 'Request rejected')}>Reject</Button>
            </div>
          </section>
        )}

        {isApplicant && req.status === 'changes_requested' && (
          <section className="glass-card rounded-2xl p-6 mt-5 border-2 border-amber-400/50">
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Update and resubmit</h2>
            <div className="space-y-4">
              <Input label="Event title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
              <div className="space-y-1.5">
                <label htmlFor="edit-purpose" className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase">Purpose</label>
                <textarea id="edit-purpose" rows={3} value={editPurpose} onChange={(e) => setEditPurpose(e.target.value)} className={textareaClass} />
              </div>
              <Input label="Expected attendees" type="number" min={1} value={editAttendees} onChange={(e) => setEditAttendees(e.target.value)} />
              <div className="space-y-1.5">
                <label htmlFor="edit-setup" className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase">Setup or equipment needs</label>
                <textarea id="edit-setup" rows={2} value={editSetup} onChange={(e) => setEditSetup(e.target.value)} className={textareaClass} />
              </div>
              <Button
                variant="primary"
                size="md"
                disabled={busy}
                onClick={() =>
                  run('resubmit_booking_request', {
                    p_request_id: req.id,
                    p_event_title: editTitle,
                    p_purpose: editPurpose,
                    p_attendees: Number(editAttendees),
                    p_setup_notes: editSetup || null,
                    p_comment: null,
                  }, 'Resubmitted for review')
                }
              >
                Resubmit
              </Button>
            </div>
          </section>
        )}

        <section className="glass-card rounded-2xl p-6 mt-5 border border-slate-200/80 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Timeline</h2>
          <ol className="relative border-l-2 border-slate-200 dark:border-slate-700 ml-2 space-y-5">
            {actions.map((a) => (
              <li key={a.id} className="ml-5">
                <span className="absolute -left-[7px] mt-1.5 w-3 h-3 rounded-full bg-[#1D4ED8] ring-4 ring-white dark:ring-slate-900" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {ACTION_LABEL[a.action] ?? a.action}
                  {a.actor_id === userId && <span className="ml-2 text-xs font-medium text-slate-500">you</span>}
                </p>
                <p className="text-xs text-slate-500">{formatCampusDateTime(a.created_at)}</p>
                {a.public_comment && <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{a.public_comment}</p>}
              </li>
            ))}
          </ol>
        </section>

        {cancellable && (
          <div className="mt-5 flex justify-end">
            <Button
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => {
                if (window.confirm('Cancel this request?')) {
                  run('cancel_booking_request', { p_request_id: req.id, p_reason: null }, 'Request cancelled')
                }
              }}
            >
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
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-16"><div className="h-64 rounded-2xl bg-slate-200/60 animate-pulse" /></div>}>
      <RequestDetailContent />
    </Suspense>
  )
}
