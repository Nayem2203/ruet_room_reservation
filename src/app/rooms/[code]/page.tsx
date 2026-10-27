'use client'

import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Building2, Clock, MapPin, Users } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  ROOM_TYPE_LABELS,
  campusDateKey,
  formatCampusDate,
  formatCampusTime,
  type BusySlot,
  type RoomSummary,
} from '@/lib/booking/utils'

interface RoomDetail extends RoomSummary {
  map_location: string | null
  room_facilities: {
    quantity: number
    notes: string | null
    condition_status: string
    facility_catalog: { name: string; unit_label: string } | null
  }[]
}

const DAY_START_HOUR = 8
const DAY_END_HOUR = 20
const DAYS_SHOWN = 7

function AvailabilityStrip({ busy, baseTime }: { busy: BusySlot[]; baseTime?: number }) {
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => new Date((baseTime || 0) + i * 86400000))


  return (
    <div className="space-y-3">
      {days.map((day) => {
        const key = campusDateKey(day)
        const daySlots = busy.filter((b) => campusDateKey(b.start_at) === key || campusDateKey(b.end_at) === key)
        return (
          <div key={key} className="flex items-center gap-4">
            <div className="w-24 shrink-0 text-xs font-semibold text-slate-700 dark:text-slate-300">
              {formatCampusDate(day.toISOString())}
            </div>
            <div className="flex-1">
              <div className="relative h-6 rounded-md bg-emerald-100 dark:bg-emerald-950/50 overflow-hidden" aria-hidden="true">
                {daySlots.map((slot, i) => {
                  const toHours = (iso: string) => {
                    const hh = Number(formatCampusTimeParts(iso).h)
                    const mm = Number(formatCampusTimeParts(iso).m)
                    return hh + mm / 60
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
                      className={`absolute top-0 h-full ${slot.kind === 'booked' ? 'bg-red-400' : 'bg-amber-400'}`}
                      style={{ left: `${left}%`, width: `${right - left}%` }}
                    />
                  )
                })}
              </div>
              {daySlots.length > 0 && (
                <p className="text-[11px] text-slate-500 mt-1">
                  {daySlots
                    .map((s) => `${formatCampusTime(s.start_at)}–${formatCampusTime(s.end_at)}${s.kind === 'blocked' ? ` (${s.label || 'blocked'})` : ''}`)
                    .join(', ')}
                </p>
              )}
            </div>
          </div>
        )
      })}
      <div className="flex gap-4 text-[11px] text-slate-500 pt-1">
        <span className="flex items-center"><span className="w-3 h-3 rounded-sm bg-emerald-200 mr-1.5" />Free</span>
        <span className="flex items-center"><span className="w-3 h-3 rounded-sm bg-red-400 mr-1.5" />Booked</span>
        <span className="flex items-center"><span className="w-3 h-3 rounded-sm bg-amber-400 mr-1.5" />Blocked</span>
        <span className="ml-auto">{DAY_START_HOUR}:00 – {DAY_END_HOUR}:00</span>
      </div>
    </div>
  )
}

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

function RoomDetailContent() {
  const params = useParams<{ code: string }>()
  const code = decodeURIComponent(params.code)
  const [room, setRoom] = useState<RoomDetail | null>(null)
  const [busy, setBusy] = useState<BusySlot[]>([])
  const [loading, setLoading] = useState(true)
  const [baseTime, setBaseTime] = useState<number>(0)

  useEffect(() => {
    setBaseTime(Date.now())
    const load = async () => {

      const supabase = createClient()
      const { data } = await supabase
        .from('rooms')
        .select(
          '*, facility_units(name, unit_type), room_facilities(quantity, notes, condition_status, facility_catalog(name, unit_label))'
        )
        .eq('room_code', code)
        .eq('is_active', true)
        .maybeSingle()

      if (!data) {
        setLoading(false)
        return
      }
      const found = data as unknown as RoomDetail & { id: string }
      setRoom(found)

      const nowIso = new Date().toISOString()
      const horizon = new Date(Date.now() + DAYS_SHOWN * 86400000).toISOString()
      const [bookings, blocks] = await Promise.all([
        supabase
          .from('confirmed_bookings')
          .select('start_at, end_at')
          .eq('room_id', found.id)
          .eq('status', 'confirmed')
          .gt('end_at', nowIso)
          .lt('start_at', horizon),
        supabase
          .from('room_blocks')
          .select('start_at, end_at, reason')
          .eq('room_id', found.id)
          .gt('end_at', nowIso)
          .lt('start_at', horizon),
      ])

      setBusy([
        ...((bookings.data ?? []) as { start_at: string; end_at: string }[]).map((b) => ({ ...b, kind: 'booked' as const })),
        ...((blocks.data ?? []) as { start_at: string; end_at: string; reason: string }[]).map((b) => ({
          start_at: b.start_at,
          end_at: b.end_at,
          kind: 'blocked' as const,
          label: b.reason,
        })),
      ])
      setLoading(false)
    }
    load()
  }, [code])

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16">
        <div className="h-64 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      </div>
    )
  }

  if (!room) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Room not found</h1>
        <Link href="/rooms" className="inline-block mt-4">
          <Button variant="outline" size="sm">Back to rooms</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link href="/rooms" className="inline-flex items-center text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8]">
          <ArrowLeft className="w-3.5 h-3.5 mr-1" /> All rooms
        </Link>

        <div className="mt-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-[#60A5FA]">
              {room.room_code}
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-3">{room.name}</h1>
            <p className="text-sm text-slate-500 mt-1">{ROOM_TYPE_LABELS[room.room_type] ?? room.room_type}</p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-2">
            {room.booking_enabled ? (
              <Link href={`/rooms/${encodeURIComponent(room.room_code)}/book`}>
                <Button variant="primary" size="lg">Request this room</Button>
              </Link>
            ) : (
              <Badge variant="neutral" icon={false}>Not bookable yet</Badge>
            )}
          </div>
        </div>

        {room.description && <p className="text-sm text-slate-700 dark:text-slate-300 mt-5 max-w-3xl">{room.description}</p>}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
          {[
            { icon: Users, label: 'Capacity', value: `${room.capacity} seats` },
            { icon: Building2, label: 'Owner', value: room.facility_units?.name ?? '—' },
            { icon: MapPin, label: 'Location', value: `${room.building}, ${room.floor} floor` },
            { icon: Clock, label: 'Booking length', value: `${room.min_duration_minutes}–${room.max_duration_minutes} min` },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="glass-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800">
              <Icon className="w-4 h-4 text-[#0F766E] mb-2" />
              <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">{label}</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{value}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mt-8">
          <section className="lg:col-span-3 glass-card rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Next 7 days</h2>
            <AvailabilityStrip busy={busy} baseTime={baseTime} />
          </section>


          <div className="lg:col-span-2 space-y-6">
            <section className="glass-card rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">Facilities</h2>
              {room.room_facilities.length === 0 ? (
                <p className="text-sm text-slate-500">None listed.</p>
              ) : (
                <ul className="space-y-2">
                  {room.room_facilities.map((f, i) => (
                    <li key={i} className="flex items-center justify-between text-sm">
                      <span className="text-slate-800 dark:text-slate-200">{f.facility_catalog?.name}</span>
                      <span className="flex items-center gap-2">
                        {f.condition_status !== 'operational' && (
                          <Badge variant="warning" icon={false}>{f.condition_status.replace('_', ' ')}</Badge>
                        )}
                        <span className="text-xs font-semibold text-slate-500">×{f.quantity}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="glass-card rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">Rules</h2>
              <dl className="text-sm space-y-2 text-slate-700 dark:text-slate-300">
                <div className="flex justify-between"><dt>Book up to</dt><dd className="font-semibold">{room.advance_booking_days} days ahead</dd></div>
                {(room.buffer_before_minutes > 0 || room.buffer_after_minutes > 0) && (
                  <div className="flex justify-between">
                    <dt>Buffer</dt>
                    <dd className="font-semibold">{room.buffer_before_minutes} before / {room.buffer_after_minutes} after min</dd>
                  </div>
                )}
                {room.cancellation_policy && <div className="pt-2 text-xs text-slate-500">{room.cancellation_policy}</div>}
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
    <Suspense fallback={<div className="max-w-5xl mx-auto px-4 py-16"><div className="h-64 rounded-2xl bg-slate-200/60 animate-pulse" /></div>}>
      <RoomDetailContent />
    </Suspense>
  )
}
