'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ShieldCheck,
  CheckCircle2,
  Eye,
  Inbox,
  MapPin,
  Users,
  Calendar,
  ExternalLink,
} from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'
import { formatCampusDateTime, formatFloor } from '@/shared/booking/utils'

interface SecurityNotice {
  id: string
  request_code: string
  event_title: string
  booking_mode: 'individual' | 'organization'
  expected_attendees: number
  start_at: string
  end_at: string
  security_notified_at: string
  security_seen_at: string | null
  security_seen_by_name: string | null
  applicant_contact_snapshot: {
    full_name?: string
    email?: string
    student_or_staff_id?: string
  } | null
  organization_snapshot: { name?: string } | null
  room_name: string
  room_code: string
  building: string
  floor: string
}

interface SecurityNoticesPayload {
  notices: SecurityNotice[]
  counts: { total: number; unseen: number; seen: number }
}

export function SecurityOfficeView() {
  const cached = getCachedApiData<SecurityNoticesPayload>('/api/admin/security-notices')
  const [notices, setNotices] = useState<SecurityNotice[]>(() => cached?.notices || [])
  const [counts, setCounts] = useState<{ total: number; unseen: number; seen: number }>(
    () => cached?.counts || { total: 0, unseen: 0, seen: 0 }
  )
  const [loading, setLoading] = useState(() => !cached)
  const [tab, setTab] = useState<'unseen' | 'seen' | 'all'>('unseen')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadNotices = useCallback(async () => {
    setError(null)
    try {
      const res = await apiFetch<SecurityNoticesPayload>('/api/admin/security-notices')
      setNotices(res.notices || [])
      setCounts(res.counts || { total: 0, unseen: 0, seen: 0 })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Security Office requisitions.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadNotices()
    }, 0)
    return () => window.clearTimeout(t)
  }, [loadNotices])

  const markAsSeen = async (id: string) => {
    setBusyId(id)
    setError(null)
    try {
      const res = await apiFetch<{ success: boolean; security_seen_at: string }>(
        `/api/admin/security-notices/${id}/seen`,
        { method: 'POST' }
      )
      setNotices((prev) =>
        prev.map((n) =>
          n.id === id
            ? {
                ...n,
                security_seen_at: res.security_seen_at || new Date().toISOString(),
              }
            : n
        )
      )
      setCounts((prev) => ({
        ...prev,
        unseen: Math.max(0, prev.unseen - 1),
        seen: prev.seen + 1,
      }))
      await loadNotices()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark requisition as seen.')
    } finally {
      setBusyId(null)
    }
  }

  const visibleNotices = notices.filter((n) => {
    if (tab === 'unseen') return !n.security_seen_at
    if (tab === 'seen') return Boolean(n.security_seen_at)
    return true
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] mb-2">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>RUET Security Office</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Approved venue requisitions
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Approved schedules for Central Auditorium and Central Cafeteria are forwarded here automatically.
          </p>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => setTab('unseen')}
          className={`surface-card surface-card-interactive p-5 cursor-pointer ${
            counts.unseen > 0 ? 'border-[var(--warning)] bg-[var(--warning-bg)]/40' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-medium ${
                counts.unseen > 0 ? 'text-[var(--warning)]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Unseen Requisitions
            </span>
            <Eye
              className={`w-4 h-4 ${counts.unseen > 0 ? 'text-[var(--warning)]' : 'text-slate-400'}`}
              strokeWidth={1.75}
            />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {counts.unseen}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Awaiting acknowledgement</p>
        </div>

        <div
          onClick={() => setTab('seen')}
          className="surface-card surface-card-interactive p-5 cursor-pointer border-[var(--success-border)]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--success)]">Seen</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--success)]" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-semibold text-[var(--success)] tabular-nums">
            {counts.seen}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Acknowledged by Security Office</p>
        </div>

        <div
          onClick={() => setTab('all')}
          className="surface-card surface-card-interactive p-5 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Notices</span>
            <ShieldCheck className="w-4 h-4 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {counts.total}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">All forwarded schedules</p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] text-xs font-medium text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {(
          [
            { key: 'unseen', label: `Unseen (${counts.unseen})` },
            { key: 'seen', label: `Seen (${counts.seen})` },
            { key: 'all', label: `All (${counts.total})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              tab === t.key
                ? 'bg-[#0F3A60] dark:bg-[#1E5F9A] text-white'
                : 'bg-[var(--surface)] border border-[var(--border)] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Requisitions List */}
      <div className="space-y-3">
        {loading ? (
          [0, 1].map((i) => (
            <div key={i} className="h-28 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
          ))
        ) : visibleNotices.length === 0 ? (
          <div className="surface-card p-10 text-center border-dashed">
            <Inbox className="w-9 h-9 text-slate-400 mx-auto mb-2.5" strokeWidth={1.75} />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {tab === 'unseen'
                ? 'No unseen requisitions right now'
                : 'No requisitions in this view'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Confirmed Auditorium and Cafeteria bookings appear here automatically.
            </p>
          </div>
        ) : (
          visibleNotices.map((notice) => (
            <div
              key={notice.id}
              className={`surface-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                !notice.security_seen_at ? 'border-l-[3px] border-l-[var(--warning)]' : ''
              }`}
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-code text-xs font-semibold px-2 py-0.5 rounded bg-[var(--brand-primary-soft)] text-[#0C2D57] dark:text-[#60A5FA]">
                    {notice.request_code}
                  </span>
                  {notice.security_seen_at ? (
                    <Badge variant="success">Seen</Badge>
                  ) : (
                    <Badge variant="warning">New requisition</Badge>
                  )}
                </div>

                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {notice.event_title}
                </h2>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
                    {notice.room_name} ({notice.room_code}) · {notice.building}, {formatFloor(notice.floor)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
                    {notice.expected_attendees} attendees
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
                    {formatCampusDateTime(notice.start_at)} — {formatCampusDateTime(notice.end_at)}
                  </span>
                  <span>
                    Applicant:{' '}
                    {notice.booking_mode === 'organization'
                      ? notice.organization_snapshot?.name || notice.applicant_contact_snapshot?.full_name
                      : notice.applicant_contact_snapshot?.full_name || 'Applicant'}
                  </span>
                </div>

                {notice.security_seen_at && (
                  <p className="text-[11px] text-[var(--success)] tabular-nums">
                    Seen{notice.security_seen_by_name ? ` by ${notice.security_seen_by_name}` : ''} on{' '}
                    {formatCampusDateTime(notice.security_seen_at)}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!notice.security_seen_at && (
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={busyId === notice.id}
                    onClick={() => markAsSeen(notice.id)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
                    Mark as Seen
                  </Button>
                )}
                <Link href={`/requests/${notice.id}`}>
                  <Button variant="outline" size="sm">
                    View Details
                    <ExternalLink className="w-3.5 h-3.5 ml-1.5" strokeWidth={1.75} />
                  </Button>
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
