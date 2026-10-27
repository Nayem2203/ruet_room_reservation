'use client'

import React, { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Check } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { callRpc } from '@/lib/supabase/rpc'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BookingModeSelector, type BookingModeSelection } from '@/components/booking/BookingModeSelector'
import {
  ROOM_TYPE_LABELS,
  campusToIso,
  checkBookingWindow,
  formatCampusDateTime,
  type BusySlot,
  type RoomSummary,
} from '@/lib/booking/utils'

type RoomRow = RoomSummary & { id: string }

const textareaClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-300/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]'

const STEPS = ['Applicant', 'Details', 'Review'] as const

function BookingWizard() {
  const params = useParams<{ code: string }>()
  const router = useRouter()
  const code = decodeURIComponent(params.code)

  const [room, setRoom] = useState<RoomRow | null>(null)
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<BusySlot[]>([])

  const [step, setStep] = useState(0)
  const [mode, setMode] = useState<BookingModeSelection>({ mode: 'individual' })
  const [title, setTitle] = useState('')
  const [purpose, setPurpose] = useState('')
  const [attendees, setAttendees] = useState('')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [setupNotes, setSetupNotes] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const [{ data: auth }, { data }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('rooms').select('*, facility_units(name, unit_type)').eq('room_code', code).eq('is_active', true).maybeSingle(),
      ])
      setSignedIn(Boolean(auth.user))
      setRoom((data as unknown as RoomRow) ?? null)
      setLoading(false)
    }
    load()
  }, [code])

  // Load conflicts around the chosen day so the form can warn before submitting
  useEffect(() => {
    if (!room || !date) return
    let cancelled = false
    const run = async () => {
      const supabase = createClient()
      const from = campusToIso(date, '00:00')
      const to = new Date(new Date(from).getTime() + 86400000).toISOString()
      const [bookings, blocks] = await Promise.all([
        supabase.from('confirmed_bookings').select('start_at, end_at').eq('room_id', room.id).eq('status', 'confirmed').lt('start_at', to).gt('end_at', from),
        supabase.from('room_blocks').select('start_at, end_at, reason').eq('room_id', room.id).lt('start_at', to).gt('end_at', from),
      ])
      if (cancelled) return
      setBusy([
        ...((bookings.data ?? []) as { start_at: string; end_at: string }[]).map((b) => ({ ...b, kind: 'booked' as const })),
        ...((blocks.data ?? []) as { start_at: string; end_at: string; reason: string }[]).map((b) => ({
          start_at: b.start_at,
          end_at: b.end_at,
          kind: 'blocked' as const,
          label: b.reason,
        })),
      ])
    }
    run()
    return () => {
      cancelled = true
    }
  }, [room, date])

  const startIso = date && startTime ? campusToIso(date, startTime) : ''
  const endIso = date && endTime ? campusToIso(date, endTime) : ''

  const detailsError = useMemo(() => {
    if (!room) return null
    if (!title.trim()) return 'Enter an event title'
    if (!purpose.trim()) return 'Describe the purpose'
    if (!date || !startTime || !endTime) return 'Choose a date, start time, and end time'
    return checkBookingWindow({
      startIso,
      endIso,
      attendees: Number(attendees),
      room,
      busy,
    })
  }, [room, title, purpose, date, startTime, endTime, startIso, endIso, attendees, busy])

  const applicantError =
    mode.mode === 'organization' && !mode.organizationId ? 'Select an organization you are authorized to book for' : null

  const submit = async () => {
    if (!room) return
    setSubmitting(true)
    setSubmitError(null)
    const { data, error } = await callRpc<string>('create_booking_request', {
      p_room_id: room.id,
      p_mode: mode.mode,
      p_organization_id: mode.mode === 'organization' ? mode.organizationId : null,
      p_event_title: title,
      p_purpose: purpose,
      p_attendees: Number(attendees),
      p_start_at: startIso,
      p_end_at: endIso,
      p_setup_notes: setupNotes || null,
    })
    setSubmitting(false)
    if (error || !data) {
      setSubmitError(error?.message ?? 'Could not submit the request')
      return
    }
    router.push(`/requests/${data}?submitted=1`)
  }

  if (loading) {
    return <div className="max-w-3xl mx-auto px-4 py-16"><div className="h-64 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" /></div>
  }

  if (!room) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Room not found</h1>
        <Link href="/rooms" className="inline-block mt-4"><Button variant="outline" size="sm">Back to rooms</Button></Link>
      </div>
    )
  }

  if (!signedIn) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Sign in to request {room.name}</h1>
        <Link href={`/login?next=/rooms/${encodeURIComponent(room.room_code)}/book`} className="inline-block mt-5">
          <Button variant="primary" size="md">Sign in</Button>
        </Link>
      </div>
    )
  }

  if (!room.booking_enabled) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">{room.name} is not open for requests yet</h1>
        <Link href={`/rooms/${encodeURIComponent(room.room_code)}`} className="inline-block mt-5"><Button variant="outline" size="sm">Back to room</Button></Link>
      </div>
    )
  }

  const nextDisabled = step === 0 ? Boolean(applicantError) : step === 1 ? Boolean(detailsError) : false

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link href={`/rooms/${encodeURIComponent(room.room_code)}`} className="inline-flex items-center text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8]">
          <ArrowLeft className="w-3.5 h-3.5 mr-1" /> {room.name}
        </Link>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-3">Request {room.name}</h1>

        <ol className="flex items-center gap-2 mt-6 mb-6" aria-label="Progress">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-2 flex-1">
              <span className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${i < step ? 'bg-emerald-600 text-white' : i === step ? 'bg-[#1D4ED8] text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}>
                {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
              </span>
              <span className={`text-xs font-semibold ${i === step ? 'text-slate-900 dark:text-white' : 'text-slate-500'}`}>{label}</span>
              {i < STEPS.length - 1 && <span className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />}
            </li>
          ))}
        </ol>

        <div className="glass-card rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800">
          {step === 0 && (
            <BookingModeSelector value={mode} onChange={setMode} />
          )}

          {step === 1 && (
            <div className="space-y-5">
              <Input label="Event title" required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} />
              <div className="space-y-1.5">
                <label htmlFor="purpose" className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                  Purpose <span className="text-red-500">*</span>
                </label>
                <textarea id="purpose" rows={3} value={purpose} onChange={(e) => setPurpose(e.target.value)} className={textareaClass} maxLength={1000} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
                <Input label="Start" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                <Input label="End" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
              <Input
                label="Expected attendees"
                type="number"
                min={1}
                max={room.capacity}
                required
                value={attendees}
                onChange={(e) => setAttendees(e.target.value)}
                helperText={`Capacity ${room.capacity}`}
              />
              <div className="space-y-1.5">
                <label htmlFor="setup" className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase">Setup or equipment needs</label>
                <textarea id="setup" rows={2} value={setupNotes} onChange={(e) => setSetupNotes(e.target.value)} className={textareaClass} maxLength={500} />
              </div>
              {detailsError && title && purpose && date && startTime && endTime && (
                <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">{detailsError}</p>
              )}
            </div>
          )}

          {step === 2 && (
            <div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                {[
                  ['Room', `${room.name} (${ROOM_TYPE_LABELS[room.room_type] ?? room.room_type})`],
                  ['Booking as', mode.mode === 'organization' ? mode.organizationName ?? 'Organization' : 'Myself'],
                  ['Event', title],
                  ['Attendees', attendees],
                  ['Starts', formatCampusDateTime(startIso)],
                  ['Ends', formatCampusDateTime(endIso)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">{k}</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">{v}</dd>
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <dt className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">Purpose</dt>
                  <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{purpose}</dd>
                </div>
                {setupNotes && (
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">Setup</dt>
                    <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{setupNotes}</dd>
                  </div>
                )}
              </dl>
              <p className="mt-5 text-xs text-slate-600 dark:text-slate-400 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                This is a request. The room is not reserved until it is approved.
              </p>
              {submitError && <p role="alert" className="mt-4 text-sm font-medium text-red-700 dark:text-red-400">{submitError}</p>}
            </div>
          )}

          <div className="flex justify-between mt-8 pt-5 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" size="md" disabled={step === 0 || submitting} onClick={() => setStep((s) => s - 1)}>Back</Button>
            {step < 2 ? (
              <Button variant="primary" size="md" disabled={nextDisabled} onClick={() => setStep((s) => s + 1)}>Continue</Button>
            ) : (
              <Button variant="primary" size="md" disabled={submitting} onClick={submit}>
                {submitting ? 'Submitting…' : 'Submit request'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function BookRoomPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-16"><div className="h-64 rounded-2xl bg-slate-200/60 animate-pulse" /></div>}>
      <BookingWizard />
    </Suspense>
  )
}
