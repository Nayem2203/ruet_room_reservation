'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { CalendarX2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { STATUS_META, formatCampusDateTime, type RequestStatus } from '@/lib/booking/utils'

interface RequestRow {
  id: string
  request_code: string
  event_title: string
  status: RequestStatus
  booking_mode: 'individual' | 'organization'
  start_at: string
  end_at: string
  created_at: string
  organization_snapshot: { name: string } | null
  rooms: { name: string; room_code: string } | null
}

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'In review' },
  { key: 'action', label: 'Needs changes' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'closed', label: 'Closed' },
] as const

type TabKey = (typeof TABS)[number]['key']

export default function MyRequestsPage() {
  const [rows, setRows] = useState<RequestRow[]>([])
  const [loading, setLoading] = useState(true)
  const [signedIn, setSignedIn] = useState(true)
  const [tab, setTab] = useState<TabKey>('all')
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState<number>(0)

  useEffect(() => {
    setNow(Date.now())
    const load = async () => {
      const supabase = createClient()
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) {
        setSignedIn(false)
        setLoading(false)
        return
      }
      const { data, error } = await supabase
        .from('booking_requests')
        .select('id, request_code, event_title, status, booking_mode, start_at, end_at, created_at, organization_snapshot, rooms(name, room_code)')
        .eq('applicant_user_id', auth.user.id)
        .order('created_at', { ascending: false })

      if (error) setError('Could not load your requests.')
      else setRows((data ?? []) as unknown as RequestRow[])
      setLoading(false)
    }
    load()
  }, [])

  const matches = (r: RequestRow): boolean => {
    const currentTime = now || 0
    switch (tab) {
      case 'active':
        return r.status === 'submitted' || r.status === 'under_review'
      case 'action':
        return r.status === 'changes_requested'
      case 'upcoming':
        return r.status === 'approved' && (currentTime === 0 || new Date(r.end_at).getTime() > currentTime)
      case 'closed':
        return ['rejected', 'cancelled', 'completed'].includes(r.status) || (r.status === 'approved' && currentTime > 0 && new Date(r.end_at).getTime() <= currentTime)
      default:
        return true
    }
  }


  const visible = rows.filter(matches)

  if (!loading && !signedIn) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Sign in to see your bookings</h1>
        <Link href="/login?next=/my-requests" className="inline-block mt-5"><Button variant="primary" size="md">Sign in</Button></Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">My bookings</h1>
          <Link href="/rooms"><Button variant="primary" size="sm">New request</Button></Link>
        </div>

        <div className="flex gap-1.5 mt-6 overflow-x-auto" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${tab === t.key ? 'bg-[#1D4ED8] text-white' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-3">
          {loading ? (
            [0, 1, 2].map((i) => <div key={i} className="h-24 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />)
          ) : error ? (
            <div className="p-6 rounded-2xl border border-red-200 bg-red-50 text-sm text-red-800">{error}</div>
          ) : visible.length === 0 ? (
            <div className="p-12 text-center rounded-2xl glass-card border border-dashed border-slate-300 dark:border-slate-700">
              <CalendarX2 className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Nothing here</p>
            </div>
          ) : (
            visible.map((r) => (
              <Link
                key={r.id}
                href={`/requests/${r.id}`}
                className="block glass-card rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 hover:shadow-md transition-shadow focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">{r.event_title}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{r.rooms?.name}</p>
                  </div>
                  <Badge variant={STATUS_META[r.status].variant} icon={false}>{STATUS_META[r.status].label}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-slate-500">
                  <span>{formatCampusDateTime(r.start_at)}</span>
                  <span className="font-mono">{r.request_code}</span>
                  {r.booking_mode === 'organization' && r.organization_snapshot && <span>{r.organization_snapshot.name}</span>}
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
