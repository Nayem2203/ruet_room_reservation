'use client'

import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Building2, Calendar, Clock, MapPin, Users, Copy, Check } from 'lucide-react'
import { apiFetch } from '@/frontend/services/api-client'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'
import {
  ROOM_TYPE_LABELS,
  campusDateKey,
  campusToIso,
  formatCampusDate,
  formatCampusTime,
  formatFloor,
  type BusySlot,
  type RoomSummary,
} from '@/shared/booking/utils'

interface AvailabilityRule {
  day_of_week: number
  start_time: string
  end_time: string
}

interface RoomDetail extends RoomSummary {
  map_location: string | null
  workflow?: { id: string; name: string } | null
  room_facilities: {
    quantity: number
    notes: string | null
    condition_status: string
    facility_catalog: { name: string; unit_label: string } | null
  }[]
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_START_HOUR = 8
const DAY_END_HOUR = 20
const DAYS_SHOWN = 7

function formatCampusTimeParts(iso: string): { h: string; m: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso))
  return {
    h: parts.find((p) => p.type === 'hour')?.value ?? '0',
    m: parts.find((p) => p.type === 'minute')?.value ?? '0',
  }
}

function AvailabilityStrip({ busy, baseDate }: { busy: BusySlot[]; baseDate: string }) {
  if (!baseDate) return null
  const startMs = new Date(`${baseDate}T00:00:00+06:00`).getTime()
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => new Date(startMs + i * 86400000))

  return (
    <div className="space-y-3">
      {days.map((day) => {
        const key = campusDateKey(day)
        const daySlots = busy.filter(
          (b) => campusDateKey(b.start_at) === key || campusDateKey(b.end_at) === key
        )
        return (
          <div key={key} className="flex items-start sm:items-center gap-3 sm:gap-4">
            <div className="w-24 shrink-0 text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums pt-1 sm:pt-0">
              {formatCampusDate(day.toISOString())}
            </div>
            <div className="flex-1">
              <div
                className="relative h-6 rounded-md slot-available overflow-hidden"
                role="img"
                aria-label={`${formatCampusDate(day.toISOString())} schedule: ${
                  daySlots.length === 0
                    ? 'Open all day'
                    : daySlots
                        .map((s) => `${formatCampusTime(s.start_at)} to ${formatCampusTime(s.end_at)} ${s.kind}`)
                        .join(', ')
                }`}
              >
                {daySlots.map((slot, i) => {
                  const toHours = (iso: string) => {
                    const p = formatCampusTimeParts(iso)
                    return Number(p.h) + Number(p.m) / 60
                  }
                  const sameDayStart = campusDateKey(slot.start_at) === key
                  const sameDayEnd = campusDateKey(slot.end_at) === key
                  const s = sameDayStart ? toHours(slot.start_at) : DAY_START_HOUR
                  const e = sameDayEnd ? toHours(slot.end_at) : DAY_END_HOUR
                  const left = Math.max(0, ((s - DAY_START_HOUR) / (DAY_END_HOUR - DAY_START_HOUR)) * 100)
                  const right = Math.min(100, ((e - DAY_START_HOUR) / (DAY_END_HOUR - DAY_START_HOUR)) * 100)
                  if (right <= left) return null
                  return (
                    <div
                      key={i}
                      className={`absolute top-0 h-full ${slot.kind === 'booked' ? 'slot-booked' : 'slot-blocked'}`}
                      style={{ left: `${left}%`, width: `${right - left}%` }}
                    />
                  )
                })}
              </div>
              {daySlots.length > 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {daySlots
                    .map(
                      (s) =>
                        `${formatCampusTime(s.start_at)}–${formatCampusTime(s.end_at)}${
                          s.kind === 'blocked' ? ` (${s.label || 'blocked'})` : ' (confirmed)'
                        }`
                    )
                    .join(', ')}
                </p>
              )}
            </div>
          </div>
        )
      })}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-slate-400 pt-2 border-t border-[var(--border)]">
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-sm slot-available inline-block" />
          Available
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-sm slot-booked inline-block" />
          Confirmed booking
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-sm slot-blocked inline-block" />
          Blocked / maintenance
        </span>
        <span className="ml-auto tabular-nums">
          {DAY_START_HOUR}:00–{DAY_END_HOUR}:00 BST (UTC+6)
        </span>
      </div>
    </div>
  )
}

function RoomDetailContent() {
  const params = useParams<{ code: string }>()
  const code = decodeURIComponent(params.code)

  const [room, setRoom] = useState<RoomDetail | null>(null)
  const [busy, setBusy] = useState<BusySlot[]>([])
  const [rules, setRules] = useState<AvailabilityRule[]>([])
  const [selectedDate, setSelectedDate] = useState<string>(() => campusDateKey(new Date()))
  const [loading, setLoading] = useState(true)
  const [copiedCode, setCopiedCode] = useState(false)

  useEffect(() => {
    const load = async () => {
      try {
        const fromIso = campusToIso(selectedDate, '00:00')
        const toIso = new Date(new Date(fromIso).getTime() + DAYS_SHOWN * 86400000).toISOString()

        const res = await apiFetch<{
          room: RoomDetail
          confirmedBookings: { start_at: string; end_at: string }[]
          blocks: { start_at: string; end_at: string; reason: string }[]
          availabilityRules: AvailabilityRule[]
        }>(`/api/rooms/${encodeURIComponent(code)}?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`)

        setRoom(res.room)
        setRules(res.availabilityRules ?? [])
        setBusy([
          ...(res.confirmedBookings ?? []).map((b) => ({ ...b, kind: 'booked' as const })),
          ...(res.blocks ?? []).map((b) => ({
            start_at: b.start_at,
            end_at: b.end_at,
            kind: 'blocked' as const,
            label: b.reason,
          })),
        ])
      } catch {
        setRoom(null)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [code, selectedDate])

  const handleCopyCode = () => {
    if (!room) return
    navigator.clipboard?.writeText(room.room_code).then(() => {
      setCopiedCode(true)
      window.setTimeout(() => setCopiedCode(false), 1800)
    }).catch(() => {})
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="h-64 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
      </div>
    )
  }

  if (!room) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Room not found</h1>
        <Link href="/rooms" className="inline-block mt-4">
          <Button variant="outline" size="sm">Back to rooms</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--background)] py-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link
          href="/rooms"
          className="inline-flex items-center text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0F3A60] dark:hover:text-[#60A5FA]"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} />
          All rooms
        </Link>

        <div className="mt-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2">
              <span className="font-mono-code text-xs font-semibold px-2.5 py-1 rounded bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] border border-[var(--border)]">
                {room.room_code}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copy room code"
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border)] bg-[var(--surface)] text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3 h-3 text-[var(--success)]" strokeWidth={2} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" strokeWidth={1.75} />
                    <span>Copy code</span>
                  </>
                )}
              </button>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white mt-3">
              {room.name}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {ROOM_TYPE_LABELS[room.room_type] ?? room.room_type}
            </p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-2">
            {room.booking_enabled ? (
              <Link href={`/rooms/${encodeURIComponent(room.room_code)}/book`}>
                <Button variant="primary" size="lg">Apply for booking</Button>
              </Link>
            ) : (
              <Badge variant="neutral">Not bookable</Badge>
            )}
          </div>
        </div>

        {room.description && (
          <p className="text-sm text-slate-700 dark:text-slate-300 mt-5 max-w-3xl leading-relaxed">
            {room.description}
          </p>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
          {[
            { icon: Users, label: 'Capacity', value: `${room.capacity} seats` },
            { icon: Building2, label: 'Owner authority', value: room.facility_units?.name ?? 'Unassigned' },
            { icon: MapPin, label: 'Location', value: `${room.building}${formatFloor(room.floor) ? `, ${formatFloor(room.floor)}` : ''}` },
            { icon: Clock, label: 'Booking length', value: `${room.min_duration_minutes}–${room.max_duration_minutes} min` },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="surface-card p-4">
              <Icon className="w-4 h-4 text-[#0F3A60] dark:text-[#60A5FA] mb-2" strokeWidth={1.75} />
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {value}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mt-6">
          <section className="lg:col-span-3 surface-card p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} />
                <span>Availability (7-day window)</span>
              </h2>
              <input
                type="date"
                aria-label="Start date for availability calendar"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-xs font-medium"
              />
            </div>
            <AvailabilityStrip busy={busy} baseDate={selectedDate} />
          </section>

          <div className="lg:col-span-2 space-y-5">
            <section className="surface-card p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Facilities &amp; equipment
              </h2>
              {room.room_facilities.length === 0 ? (
                <p className="text-sm text-slate-500">None listed.</p>
              ) : (
                <ul className="space-y-2.5">
                  {room.room_facilities.map((f, i) => (
                    <li key={i} className="flex items-center justify-between text-sm">
                      <span className="text-slate-800 dark:text-slate-200">{f.facility_catalog?.name}</span>
                      <span className="flex items-center gap-2">
                        {f.condition_status !== 'operational' ? (
                          <Badge variant="warning">{f.condition_status.replace('_', ' ')}</Badge>
                        ) : (
                          <Badge variant="success">Available</Badge>
                        )}
                        <span className="text-xs font-medium text-slate-500 tabular-nums">×{f.quantity}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="surface-card p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Opening hours &amp; rules
              </h2>
              {rules.length > 0 && (
                <div className="mb-3 pb-3 border-b border-[var(--border)] space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  {rules.map((r, i) => (
                    <div key={i} className="flex justify-between tabular-nums">
                      <span className="font-medium text-slate-700 dark:text-slate-300">{DAY_NAMES[r.day_of_week]}</span>
                      <span>{r.start_time.slice(0, 5)} – {r.end_time.slice(0, 5)}</span>
                    </div>
                  ))}
                </div>
              )}
              <dl className="text-sm space-y-2 text-slate-700 dark:text-slate-300">
                <div className="flex justify-between tabular-nums">
                  <dt>Advance window</dt>
                  <dd className="font-medium">{room.advance_booking_days} days</dd>
                </div>
                {room.workflow && (
                  <div className="flex justify-between">
                    <dt>Approval chain</dt>
                    <dd className="font-medium">{room.workflow.name}</dd>
                  </div>
                )}
                {(room.buffer_before_minutes > 0 || room.buffer_after_minutes > 0) && (
                  <div className="flex justify-between tabular-nums">
                    <dt>Setup / cleanup buffer</dt>
                    <dd className="font-medium">
                      {room.buffer_before_minutes}m before / {room.buffer_after_minutes}m after
                    </dd>
                  </div>
                )}
                {room.cancellation_policy && (
                  <div className="pt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {room.cancellation_policy}
                  </div>
                )}
              </dl>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function RoomDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto px-4 py-12">
          <div className="h-64 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
        </div>
      }
    >
      <RoomDetailContent />
    </Suspense>
  )
}
