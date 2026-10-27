'use client'

import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Printer, Shield, CheckCircle2, AlertCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { formatCampusDateTime, STATUS_META, type RequestStatus } from '@/lib/booking/utils'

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
  workflow_snapshot: {
    workflow_name?: string
    steps?: { step_order: number; step_name: string; approver_role_key: string }[]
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
}

function ApplicationDocumentView() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const [data, setData] = useState<DocumentData | null>(null)
  const [actions, setActions] = useState<TimelineItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const { data: req } = await supabase
        .from('booking_requests')
        .select('*, rooms(name, room_code, building, floor, capacity)')
        .eq('id', id)
        .maybeSingle()

      if (req) {
        setData(req as unknown as DocumentData)
        const { data: act } = await supabase
          .from('approval_actions')
          .select('id, step_order, action, public_comment, created_at')
          .eq('booking_request_id', id)
          .order('created_at', { ascending: true })
        setActions((act ?? []) as unknown as TimelineItem[])
      }
      setLoading(false)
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
      {/* Print / Navigation Toolbar (hidden on print) */}
      <div className="max-w-4xl mx-auto px-4 mb-6 print:hidden flex items-center justify-between">
        <Link
          href={`/requests/${data.id}`}
          className="inline-flex items-center text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8]"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Request Details
        </Link>
        <div className="flex gap-2">
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4 mr-1.5" /> Print / Save as PDF
          </Button>
        </div>
      </div>

      {/* Official Document Sheet */}
      <div className="max-w-4xl mx-auto bg-white p-8 sm:p-12 shadow-xl print:shadow-none print:p-0 rounded-2xl border border-slate-200 print:border-none print:rounded-none">
        {/* Header */}
        <div className="text-center pb-6 border-b-2 border-slate-900">
          <div className="flex justify-center mb-2">
            <div className="w-12 h-12 rounded-xl bg-[#061838] text-white flex items-center justify-center font-bold text-lg">
              <Shield className="w-6 h-6" />
            </div>
          </div>
          <h1 className="text-xl font-black uppercase tracking-wider text-slate-950">
            Rajshahi University of Engineering & Technology
          </h1>
          <p className="text-xs font-semibold text-slate-600 tracking-wide uppercase mt-0.5">
            Directorate of Students&apos; Welfare (DSW) & Estate Office
          </p>
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1D4ED8] mt-3">
            Facility Allocation Application & Permit Slip
          </h2>
        </div>

        {/* Status Callout Box */}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between p-4 rounded-xl border-2 gap-3">
          <div className="flex items-center space-x-3">
            {isApproved ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-6 h-6 text-amber-600 shrink-0" />
            )}
            <div>
              <div className="text-xs font-bold uppercase tracking-wide">
                Document Status: <span className={isApproved ? 'text-emerald-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
                  {STATUS_META[data.status].label.toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {isApproved
                  ? 'Officially confirmed for university premises usage.'
                  : 'Provisional submission only. Does not authorize space access until approved.'}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[10px] font-mono uppercase text-slate-500 block">Tracking Code</span>
            <span className="font-mono text-sm font-black tracking-wider text-slate-900">{data.request_code}</span>
          </div>
        </div>

        {/* Section 1 & 2: Applicant & Organization Info */}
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

        {/* Section 3: Allocated Space & Time */}
        <div className="mt-4 border border-slate-200 rounded-lg p-4 text-xs space-y-2">
          <h3 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">3. Facility & Schedule Details</h3>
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
              <span>{room?.building}, {room?.floor} floor</span>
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

        {/* Section 4: Event Scope & Setup */}
        <div className="mt-4 border border-slate-200 rounded-lg p-4 text-xs space-y-2">
          <h3 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">4. Event Scope & Requirements</h3>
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
              <span className="text-[10px] text-slate-500 block">Equipment & Logistics Notes</span>
              <p className="text-slate-700 mt-0.5">{data.setup_notes}</p>
            </div>
          )}
        </div>

        {/* Section 5: Official Workflow Actions Log */}
        {actions.length > 0 && (
          <div className="mt-4 border border-slate-200 rounded-lg p-4 text-xs">
            <h3 className="font-bold uppercase tracking-wider text-slate-500 text-[10px] mb-2">5. Review & Authorization Record</h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] text-slate-500 uppercase">
                  <th className="py-1">Action</th>
                  <th className="py-1">Date & Time</th>
                  <th className="py-1">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {actions.map((act) => (
                  <tr key={act.id}>
                    <td className="py-1.5 font-semibold capitalize">{act.action.replace('_', ' ')}</td>
                    <td className="py-1.5 text-slate-600">{formatCampusDateTime(act.created_at)}</td>
                    <td className="py-1.5 text-slate-600">{act.public_comment || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Section 6: Official Undertaking & Signatures */}
        <div className="mt-6 pt-4 border-t border-slate-200 text-[10px] text-slate-600 space-y-2">
          <p className="font-semibold text-slate-800">Campus Compliance Undertaking:</p>
          <p>
            The applicant agrees to maintain campus discipline, vacate the space strictly within the allotted window,
            prevent damage to university audio-visual assets and furniture, and observe noise regulations.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-12 text-center text-xs">
            <div className="border-t border-slate-400 pt-2">
              <span className="font-bold block">Applicant Signature</span>
              <span className="text-[10px] text-slate-500">{applicant?.full_name}</span>
            </div>
            <div className="border-t border-slate-400 pt-2">
              <span className="font-bold block">Department / Advisor</span>
              <span className="text-[10px] text-slate-500">Seal & Date</span>
            </div>
            <div className="border-t border-slate-400 pt-2">
              <span className="font-bold block">DSW / Estate Officer</span>
              <span className="text-[10px] text-slate-500">Official Sanction</span>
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
