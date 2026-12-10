'use client'

import React, { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Check, Building2, Save } from 'lucide-react'
import { apiFetch } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { Button } from '@/frontend/components/ui/button'
import { Input } from '@/frontend/components/ui/input'
import { BookingModeSelector, type BookingModeSelection } from '@/frontend/components/booking/BookingModeSelector'
import {
  ROOM_TYPE_LABELS,
  campusDateKey,
  campusToIso,
  checkBookingWindow,
  formatCampusDateTime,
  type BusySlot,
  type RoomSummary,
} from '@/shared/booking/utils'

interface RoomFacilityOption {
  quantity: number
  condition_status: string
  facility_catalog: { name: string; unit_label: string } | null
}

type RoomRow = RoomSummary & {
  id: string
  workflow?: { id: string; name: string } | null
  room_facilities?: RoomFacilityOption[]
}

const textareaClass =
  'w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-slate-900 dark:text-slate-100 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]'

const STEPS = ['Applicant', 'Details & Facilities', 'Review & Submit'] as const

function BookingWizard() {
  const params = useParams<{ code: string }>()
  const searchParams = useSearchParams()
  const draftId = searchParams.get('draftId')
  const router = useRouter()
  const code = decodeURIComponent(params.code)
  const { user, isLoaded } = useAuth()

  const [room, setRoom] = useState<RoomRow | null>(null)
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
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([])
  const [rulesAccepted, setRulesAccepted] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch<{ room: RoomRow }>(`/api/rooms/${encodeURIComponent(code)}`)
        setRoom(res.room)

        if (draftId) {
          const draftRes = await apiFetch<{
            request: {
              id: string
              status: string
              booking_mode: 'individual' | 'organization'
              organization_id: string | null
              organization_snapshot: { name?: string } | null
              event_title: string
              purpose: string
              expected_attendees: number
              start_at: string
              end_at: string
              setup_notes: string | null
              requested_facilities: { name: string }[] | null
              rules_accepted: boolean
            }
          }>(`/api/booking-requests/${draftId}`)

          const d = draftRes.request
          if (d && d.status === 'draft') {
            setMode({
              mode: d.booking_mode,
              organizationId: d.organization_id || undefined,
              organizationName: d.organization_snapshot?.name,
            })
            setTitle(d.event_title)
            setPurpose(d.purpose)
            setAttendees(String(d.expected_attendees))
            setDate(campusDateKey(d.start_at))
            const fmtTime = (iso: string) => {
              const parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Asia/Dhaka',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              }).formatToParts(new Date(iso))
              return `${parts.find((p) => p.type === 'hour')?.value ?? '09'}:${parts.find((p) => p.type === 'minute')?.value ?? '00'}`
            }
            setStartTime(fmtTime(d.start_at))
            setEndTime(fmtTime(d.end_at))
            setSetupNotes(d.setup_notes || '')
            setSelectedFacilities((d.requested_facilities ?? []).map((f) => f.name))
            setRulesAccepted(Boolean(d.rules_accepted))
          }
        }
      } catch {
        setRoom(null)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [code, draftId])

  useEffect(() => {
    if (!room || !date) return
    let cancelled = false
    const run = async () => {
      try {
        const from = campusToIso(date, '00:00')
        const to = new Date(new Date(from).getTime() + 86400000).toISOString()
        const res = await apiFetch<{
          confirmedBookings: { start_at: string; end_at: string }[]
          blocks: { start_at: string; end_at: string; reason: string }[]
        }>(
          `/api/rooms/${encodeURIComponent(room.room_code)}/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
        )
        if (cancelled) return
        setBusy([
          ...(res.confirmedBookings ?? []).map((b) => ({ ...b, kind: 'booked' as const })),
          ...(res.blocks ?? []).map((b) => ({
            start_at: b.start_at,
            end_at: b.end_at,
            kind: 'blocked' as const,
            label: b.reason,
          })),
        ])
      } catch {}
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
    mode.mode === 'organization' && !mode.organizationId
      ? 'Select an organization you are authorized to book for'
      : null

  const toggleFacility = (name: string) => {
    setSelectedFacilities((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    )
  }

  const submitOrDraft = async (isDraft: boolean) => {
    if (!room) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const payload = {
        roomId: room.id,
        mode: mode.mode,
        organizationId: mode.mode === 'organization' ? mode.organizationId : null,
        eventTitle: title,
        purpose,
        attendees: Number(attendees) || 1,
        startAt: startIso,
        endAt: endIso,
        setupNotes: setupNotes || null,
        requestedFacilities: selectedFacilities.map((name) => ({ name })),
        rulesAccepted,
        isDraft,
      }

      if (draftId) {
        await apiFetch(`/api/booking-requests/${draftId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            eventTitle: payload.eventTitle,
            purpose: payload.purpose,
            attendees: payload.attendees,
            startAt: payload.startAt,
            endAt: payload.endAt,
            setupNotes: payload.setupNotes,
            requestedFacilities: payload.requestedFacilities,
            rulesAccepted: payload.rulesAccepted,
          }),
        })
        if (!isDraft) {
          await apiFetch(`/api/booking-requests/${draftId}/submit`, { method: 'POST' })
        }
        router.push(isDraft ? '/my-requests' : `/requests/${draftId}?submitted=1`)
      } else {
        const res = await apiFetch<{ id: string }>('/api/booking-requests', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        router.push(isDraft ? '/my-requests' : `/requests/${res.id}?submitted=1`)
      }
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Could not save the request')
      setSubmitting(false)
    }
  }

  if (loading || !isLoaded) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="h-64 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
      </div>
    )
  }

  if (!room) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Room not found</h1>
        <Link href="/rooms" className="inline-block mt-4"><Button variant="outline" size="sm">Back to rooms</Button></Link>
      </div>
    )
  }

  if (!user) {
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
  const roomFacilities = (room.room_facilities ?? []).filter((f) => f.facility_catalog?.name)

  return (
    <div className="min-h-screen bg-[var(--background)] py-8">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link href={`/rooms/${encodeURIComponent(room.room_code)}`} className="inline-flex items-center text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0F3A60] dark:hover:text-[#60A5FA]">
          <ArrowLeft className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} /> {room.name}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-3">
          {draftId ? `Edit draft — ${room.name}` : `Request ${room.name}`}
        </h1>

        <div className="mt-3 p-3 rounded-lg bg-[var(--brand-primary-soft)]/60 dark:bg-blue-950/30 border border-[var(--border)] text-xs text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#0F3A60] dark:text-[#60A5FA] shrink-0" strokeWidth={1.75} />
          <span>
            This request routes to <strong>{room.facility_units?.name}</strong>
            {room.workflow ? ` (${room.workflow.name})` : ''}.
          </span>
        </div>

        <ol className="flex items-center gap-2 mt-6 mb-6" aria-label="Progress">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-2 flex-1">
              <span className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums ${i < step ? 'bg-[var(--success)] text-white' : i === step ? 'bg-[#0F3A60] dark:bg-[#1E5F9A] text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}>
                {i < step ? <Check className="w-3.5 h-3.5" strokeWidth={2} /> : i + 1}
              </span>
              <span className={`text-xs font-medium ${i === step ? 'text-slate-900 dark:text-white font-semibold' : 'text-slate-500'}`}>{label}</span>
              {i < STEPS.length - 1 && <span className="flex-1 h-px bg-[var(--border)]" />}
            </li>
          ))}
        </ol>

        <div className="surface-card p-5 sm:p-6">
          {step === 0 && (
            <BookingModeSelector value={mode} onChange={setMode} />
          )}

          {step === 1 && (
            <div className="space-y-5">
              <Input label="Event title" required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} />
              <div className="space-y-1.5">
                <label htmlFor="purpose" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Purpose <span className="text-[var(--danger)]">*</span>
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
                helperText={`Maximum room capacity: ${room.capacity}`}
              />

              {roomFacilities.length > 0 && (
                <div className="space-y-2">
                  <span className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                    Facilities / Equipment Required
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {roomFacilities.map((rf) => {
                      const fName = rf.facility_catalog!.name
                      const checked = selectedFacilities.includes(fName)
                      return (
                        <button
                          key={fName}
                          type="button"
                          onClick={() => toggleFacility(fName)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                            checked
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {checked ? '✓ ' : ''}{fName} (×{rf.quantity})
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="setup" className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase">Setup or equipment notes</label>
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
                  ['Booking as', mode.mode === 'organization' ? `${mode.organizationName ?? 'Organization'}${mode.organizationRole ? ` (${mode.organizationRole})` : ''}` : 'Myself (Individual)'],
                  ['Event', title],
                  ['Attendees', attendees],
                  ['Starts', formatCampusDateTime(startIso)],
                  ['Ends', formatCampusDateTime(endIso)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{k}</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">{v}</dd>
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Purpose</dt>
                  <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{purpose}</dd>
                </div>
                {selectedFacilities.length > 0 && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Requested facilities</dt>
                    <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{selectedFacilities.join(', ')}</dd>
                  </div>
                )}
                {setupNotes && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Setup notes</dt>
                    <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{setupNotes}</dd>
                  </div>
                )}
              </dl>

              <div className="mt-5 text-xs text-slate-700 dark:text-slate-300 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 space-y-2">
                <p className="font-semibold">
                  Submission Notice: Submitting an application or downloading its PDF is NOT proof of room approval.
                </p>
                {room.cancellation_policy && <p className="text-slate-600 dark:text-slate-400">{room.cancellation_policy}</p>}
                <label className="flex items-start gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rulesAccepted}
                    onChange={(e) => setRulesAccepted(e.target.checked)}
                    className="mt-0.5 rounded"
                  />
                  <span className="font-semibold">
                    I accept the university room usage rules and confirm all submitted details are accurate.
                  </span>
                </label>
              </div>

              {submitError && <p role="alert" className="mt-4 text-sm font-medium text-red-700 dark:text-red-400">{submitError}</p>}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 mt-8 pt-5 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" size="md" disabled={step === 0 || submitting} onClick={() => setStep((s) => s - 1)}>Back</Button>
            <div className="flex items-center gap-2">
              {step === 2 && (
                <Button
                  variant="outline"
                  size="md"
                  disabled={submitting || Boolean(detailsError)}
                  onClick={() => submitOrDraft(true)}
                >
                  <Save className="w-4 h-4 mr-1.5" /> Save Draft
                </Button>
              )}
              {step < 2 ? (
                <Button variant="primary" size="md" disabled={nextDisabled} onClick={() => setStep((s) => s + 1)}>Continue</Button>
              ) : (
                <Button variant="primary" size="md" disabled={submitting || !rulesAccepted} onClick={() => submitOrDraft(false)}>
                  {submitting ? 'Submitting…' : 'Submit request'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function BookRoomPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-12"><div className="h-64 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" /></div>}>
      <BookingWizard />
    </Suspense>
  )
}
