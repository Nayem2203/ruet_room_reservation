'use client'

import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Printer, Shield, CheckCircle2, AlertCircle, Download } from 'lucide-react'
import { apiFetch } from '@/frontend/services/api-client'
import { Button } from '@/frontend/components/ui/button'
import { formatCampusDateTime, formatFloor, STATUS_META, type RequestStatus } from '@/shared/booking/utils'

interface DocumentData {
  id: string
  request_code: string
  event_title: string
  purpose: string
  expected_attendees: number
  start_at: string
  end_at: string
  setup_notes: string | null
  status: RequestStatus
  submitted_at: string | null
  final_decided_at: string | null
  final_decision_note: string | null
  booking_mode: 'individual' | 'organization'
  applicant_contact_snapshot: {
    full_name?: string
    email?: string
    student_or_staff_id?: string
    user_category?: string
  } | null
  room_owner_snapshot: { unit_name?: string } | null
  organization_snapshot: { name: string; slug: string } | null
  rooms: {
    name: string
    room_code: string
    building: string
    floor: string
    capacity: number
  } | null
}

interface TimelineItem {
  id: string
  step_order: number
  action: string
  public_comment: string | null
  created_at: string
  actor_name?: string | null
}

function ApplicationDocumentView() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const [data, setData] = useState<DocumentData | null>(null)
  const [actions, setActions] = useState<TimelineItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch<{ request: DocumentData; actions: TimelineItem[] }>(
          `/api/booking-requests/${id}`
        )
        setData(res.request)
        setActions(res.actions ?? [])
      } catch {
        setData(null)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20">
        <div className="h-96 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Document not found</h1>
        <Link href="/my-requests" className="inline-block mt-4">
          <Button variant="outline" size="sm">My Bookings</Button>
        </Link>
      </div>
    )
  }

  const isApproved = data.status === 'approved'
  const applicant = data.applicant_contact_snapshot
  const room = data.rooms

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 py-8 print:py-0 print:bg-white text-slate-900">
      <div className="max-w-4xl mx-auto px-4 mb-6 print:hidden flex items-center justify-between gap-2">
        <Link
          href={`/requests/${data.id}`}
          className="inline-flex items-center text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8]"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Request Details
        </Link>
        <div className="flex gap-2">
          <a href={`/api/booking-requests/${data.id}/pdf`} download={`${data.request_code}.pdf`}>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-1.5" /> Download Official PDF
            </Button>
          </a>
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4 mr-1.5" /> Print
          </Button>
        </div>
      </div>

      {/* Official Document Sheet (never inherits website dark theme) */}
      <div className="max-w-4xl mx-auto bg-white text-slate-900 p-8 sm:p-12 shadow-xl print:shadow-none print:p-0 rounded-2xl border border-slate-200 print:border-none print:rounded-none">
        <div className="text-center pb-6 border-b-2 border-slate-900">
          <div className="flex justify-center mb-2">
            <div className="w-12 h-12 rounded-xl bg-[#061838] text-white flex items-center justify-center font-bold text-lg">
              <Shield className="w-6 h-6" />
            </div>
          </div>
          <h1 className="text-xl font-black uppercase tracking-wider text-slate-950">
            Rajshahi University of Engineering &amp; Technology
          </h1>
          <p className="text-xs font-semibold text-slate-600 tracking-wide uppercase mt-0.5">
            {data.room_owner_snapshot?.unit_name || "Directorate of Students' Welfare (DSW) & Estate Office"}
          </p>
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1D4ED8] mt-3">
            {isApproved ? 'Official Facility Allocation Approval Slip' : 'Facility Allocation Application — Not Yet Approved'}
          </h2>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between p-4 rounded-xl border-2 gap-3">
          <div className="flex items-center space-x-3">
            {isApproved ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-6 h-6 text-amber-600 shrink-0" />
            )}
            <div>
              <div className="text-xs font-bold uppercase tracking-wide">
                Document Status:{' '}
                <span className={isApproved ? 'text-emerald-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
                  {STATUS_META[data.status].label.toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {isApproved
                  ? 'Officially confirmed for university premises usage.'
                  : 'Application document only. Does not authorize space access until officially approved.'}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[10px] font-mono uppercase text-slate-500 block">Tracking Code</span>
            <span className="font-mono text-sm font-black tracking-wider text-slate-900">{data.request_code}</span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="border border-slate-200 rounded-lg p-3.5 space-y-1.5">
            <h3 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">1. Applicant Details</h3>
            <p><span className="font-semibold">Name:</span> {applicant?.full_name || '—'}</p>
            <p><span className="font-semibold">Student / Staff ID:</span> {applicant?.student_or_staff_id || '—'}</p>
            <p><span className="font-semibold">Email:</span> {applicant?.email || '—'}</p>
            <p><span className="font-semibold">Category:</span> {applicant?.user_category || 'Student'}</p>
          </div>

          <div className="border border-slate-200 rounded-lg p-3.5 space-y-1.5">
            <h3 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">2. Representation Mode</h3>
            <p><span className="font-semibold">Booking Type:</span> {data.booking_mode === 'organization' ? 'University Club / Organization' : 'Individual Academic'}</p>
            {data.booking_mode === 'organization' && data.organization_snapshot && (
              <p><span className="font-semibold">Authorized Club:</span> {data.organization_snapshot.name}</p>
            )}
            <p><span className="font-semibold">Submitted Date:</span> {data.submitted_at ? formatCampusDateTime(data.submitted_at) : '—'}</p>
            <p><span className="font-semibold">Reviewing Unit:</span> {data.room_owner_snapshot?.unit_name || 'Central Facility'}</p>
          </div>
        </div>

        <div className="mt-4 border border-slate-200 rounded-lg p-4 text-xs space-y-2">
          <h3 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">3. Facility &amp; Schedule Details</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div>
              <span className="text-[10px] text-slate-500 block">Facility Name</span>
              <span className="font-bold">{room?.name || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Room Code</span>
              <span className="font-mono font-bold">{room?.room_code || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Location</span>
              <span>{room?.building}, {formatFloor(room?.floor)}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Expected Attendance</span>
              <span className="font-bold">{data.expected_attendees} (Capacity: {room?.capacity})</span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <span className="text-[10px] text-slate-500 block">Scheduled Start Time</span>
              <span className="font-semibold">{formatCampusDateTime(data.start_at)}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Scheduled End Time</span>
              <span className="font-semibold">{formatCampusDateTime(data.end_at)}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 border border-slate-200 rounded-lg p-4 text-xs space-y-2">
          <h3 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">4. Event Scope &amp; Requirements</h3>
          <div>
            <span className="text-[10px] text-slate-500 block">Event Title</span>
            <span className="font-bold text-sm">{data.event_title}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">Declared Purpose</span>
            <p className="text-slate-700 mt-0.5 leading-relaxed">{data.purpose}</p>
          </div>
          {data.setup_notes && (
            <div>
              <span className="text-[10px] text-slate-500 block">Equipment &amp; Logistics Notes</span>
              <p className="text-slate-700 mt-0.5">{data.setup_notes}</p>
            </div>
          )}
        </div>

        {actions.length > 0 && (
          <div className="mt-4 border border-slate-200 rounded-lg p-4 text-xs">
            <h3 className="font-bold uppercase tracking-wider text-slate-500 text-[10px] mb-2">5. Review &amp; Authorization Record</h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] text-slate-500 uppercase">
                  <th className="py-1">Action</th>
                  <th className="py-1">Processed By</th>
                  <th className="py-1">Date &amp; Time</th>
                  <th className="py-1">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {actions.map((act) => (
                  <tr key={act.id}>
                    <td className="py-1.5 font-semibold capitalize">{act.action.replace('_', ' ')}</td>
                    <td className="py-1.5 text-slate-700">{act.actor_name || 'System'}</td>
                    <td className="py-1.5 text-slate-600">{formatCampusDateTime(act.created_at)}</td>
                    <td className="py-1.5 text-slate-600">{act.public_comment || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-200 text-[10px] text-slate-600 space-y-2">
          <p className="font-semibold text-slate-800">Campus Compliance Undertaking:</p>
          <p>
            The applicant agrees to maintain campus discipline, vacate the space strictly within the allotted window,
            prevent damage to university audio-visual assets and furniture, and observe university regulations.
          </p>

          <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
              <span className="font-bold uppercase tracking-wider text-slate-800 text-[10px]">
                Electronic Verification &amp; Digital Record
              </span>
              <span className="text-[10px] font-semibold text-slate-600">
                Online system record — No physical signature or paper seal required
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3">
              <div>
                <span className="text-[10px] uppercase tracking-wide text-slate-500 block">Submitted Online By</span>
                <span className="font-bold text-slate-900 block mt-0.5">{applicant?.full_name || '—'}</span>
                <span className="text-[10px] text-slate-500">
                  {data.submitted_at ? formatCampusDateTime(data.submitted_at) : 'Draft submission'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wide text-slate-500 block">Electronic Authorization</span>
                <span className={`font-bold block mt-0.5 ${isApproved ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {isApproved ? 'Approved Online' : 'Pending Online Approval'}
                </span>
                <span className="text-[10px] text-slate-500">
                  {data.final_decided_at ? formatCampusDateTime(data.final_decided_at) : 'Awaiting final workflow step'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wide text-slate-500 block">Digital Reference</span>
                <span className="font-mono font-bold text-slate-900 block mt-0.5">{data.request_code}</span>
                <span className="text-[10px] text-slate-500">RUET Room Portal</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ApplicationDocumentPage() {
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto px-4 py-20"><div className="h-96 rounded-2xl bg-slate-200/60 animate-pulse" /></div>}>
      <ApplicationDocumentView />
    </Suspense>
  )
}
