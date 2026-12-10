'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CalendarX2, FileEdit, Send, Trash2 } from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { Button } from '@/frontend/components/ui/button'
import { StatusBadge } from '@/frontend/components/ui/StatusBadge'
import { formatCampusDateTime, type RequestStatus } from '@/shared/booking/utils'

interface RequestRow {
  id: string
  request_code: string
  event_title: string
  status: RequestStatus
  booking_mode: 'individual' | 'organization'
  start_at: string
  end_at: string
  created_at: string
  current_step_order?: number
  payment_status?: 'not_required' | 'pending_upload' | 'submitted' | 'verified'
  security_notified_at?: string | null
  workflow_snapshot?: {
    notify_security_on_approval?: boolean
    steps?: { step_order: number; step_name: string }[]
  } | null
  organization_snapshot: { name: string } | null
  rooms: { name: string; room_code: string } | null
}

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'drafts', label: 'Drafts' },
  { key: 'active', label: 'In review' },
  { key: 'action', label: 'Returned for edits' },
  { key: 'upcoming', label: 'Confirmed upcoming' },
  { key: 'closed', label: 'Closed' },
] as const

type TabKey = (typeof TABS)[number]['key']

export default function MyRequestsPage() {
  const { user, isLoaded } = useAuth()
  const [rows, setRows] = useState<RequestRow[]>(
    () =>
      getCachedApiData<{ requests: RequestRow[] }>('/api/booking-requests/mine')?.requests ?? []
  )
  const [loading, setLoading] = useState(
    () => !getCachedApiData<{ requests: RequestRow[] }>('/api/booking-requests/mine')
  )
  const [tab, setTab] = useState<TabKey>('all')
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [now] = useState<number>(() => Date.now())

  const load = useCallback(async () => {
    if (!isLoaded) return
    if (!user) {
      setLoading(false)
      return
    }
    setError(null)
    try {
      const res = await apiFetch<{ requests: RequestRow[] }>('/api/booking-requests/mine')
      setRows(res.requests ?? [])
    } catch {
      setError('Could not load your requests.')
    } finally {
      setLoading(false)
    }
  }, [isLoaded, user])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(t)
  }, [load])

  const submitDraft = async (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    setBusyId(id)
    setError(null)
    try {
      await apiFetch(`/api/booking-requests/${id}/submit`, { method: 'POST' })
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit draft')
    } finally {
      setBusyId(null)
    }
  }

  const deleteDraft = async (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (!window.confirm('Delete this draft booking request?')) return
    setBusyId(id)
    setError(null)
    try {
      await apiFetch(`/api/booking-requests/${id}`, { method: 'DELETE' })
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete draft')
    } finally {
      setBusyId(null)
    }
  }

  const matches = (r: RequestRow): boolean => {
    const currentTime = now || 0
    switch (tab) {
      case 'drafts':
        return r.status === 'draft'
      case 'active':
        return r.status === 'submitted' || r.status === 'under_review'
      case 'action':
        return r.status === 'changes_requested'
      case 'upcoming':
        return r.status === 'approved' && (currentTime === 0 || new Date(r.end_at).getTime() > currentTime)
      case 'closed':
        return (
          ['rejected', 'cancelled', 'completed'].includes(r.status) ||
          (r.status === 'approved' && currentTime > 0 && new Date(r.end_at).getTime() <= currentTime)
        )
      default:
        return true
    }
  }

  const visible = rows.filter(matches)
  const pendingCount = rows.filter((r) => ['submitted', 'under_review'].includes(r.status)).length
  const actionCount = rows.filter((r) => r.status === 'changes_requested').length
  const approvedCount = rows.filter((r) => r.status === 'approved').length
  const draftCount = rows.filter((r) => r.status === 'draft').length

  if (isLoaded && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Sign in to see your requests
        </h1>
        <Link href="/login?next=/my-requests" className="inline-block mt-5">
          <Button variant="primary" size="md">Sign in</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--background)] py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            My requests
          </h1>
          <Link href="/rooms">
            <Button variant="primary" size="sm">New request</Button>
          </Link>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          {[
            { label: 'In review', val: pendingCount, cls: 'text-[#0F3A60] dark:text-[#60A5FA]' },
            { label: 'Returned for edits', val: actionCount, cls: 'text-[var(--warning)]' },
            { label: 'Confirmed', val: approvedCount, cls: 'text-[var(--success)]' },
            { label: 'Drafts', val: draftCount, cls: 'text-slate-700 dark:text-slate-300' },
          ].map((c) => (
            <div key={c.label} className="surface-card p-4">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{c.label}</div>
              <div className={`text-2xl font-semibold mt-1 tabular-nums ${c.cls}`}>{c.val}</div>
            </div>
          ))}
        </div>

        <div className="flex gap-1.5 mt-6 overflow-x-auto pb-1" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.key
                  ? 'bg-[#0F3A60] dark:bg-[#1E5F9A] text-white'
                  : 'bg-[var(--surface)] text-slate-700 dark:text-slate-300 border border-[var(--border)] hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 p-4 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] text-sm text-[var(--danger)]">
            {error}
          </div>
        )}

        <div className="mt-5 space-y-3">
          {loading ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="h-24 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
            ))
          ) : visible.length === 0 ? (
            <div className="surface-card p-12 text-center border-dashed">
              <CalendarX2 className="w-9 h-9 text-slate-400 mx-auto mb-3" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                No booking requests in this view
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Start by browsing open rooms to submit a new reservation request.
              </p>
            </div>
          ) : (
            visible.map((r) => (
              <div key={r.id} className="surface-card surface-card-interactive p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/requests/${r.id}`} className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate hover:text-[#0F3A60] dark:hover:text-[#60A5FA]">
                      {r.event_title}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{r.rooms?.name}</p>
                    {r.payment_status === 'pending_upload' ? (
                      <p className="inline-flex items-center mt-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)]">
                        Action required: Upload bank receipt
                      </p>
                    ) : (r.status === 'submitted' || r.status === 'under_review') &&
                      r.workflow_snapshot?.steps &&
                      r.workflow_snapshot.steps.length > 0 ? (
                      <p className="text-[11px] font-medium text-[#0F3A60] dark:text-[#60A5FA] mt-1 tabular-nums">
                        Step {Math.min(r.current_step_order ?? 1, r.workflow_snapshot.steps.length)}/
                        {r.workflow_snapshot.steps.length} ·{' '}
                        {r.workflow_snapshot.steps.find((s) => s.step_order === (r.current_step_order ?? 1))?.step_name ??
                          'In review'}
                      </p>
                    ) : r.status === 'approved' && r.security_notified_at ? (
                      <p className="text-[11px] font-medium text-[var(--success)] mt-1">
                        Confirmed · Security Office notified
                      </p>
                    ) : null}
                  </Link>
                  <StatusBadge status={r.status} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-[var(--border)]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{formatCampusDateTime(r.start_at)}</span>
                    <span className="font-mono-code">{r.request_code}</span>
                    {r.booking_mode === 'organization' && r.organization_snapshot && (
                      <span>{r.organization_snapshot.name}</span>
                    )}
                  </div>
                  {r.status === 'draft' && r.rooms?.room_code && (
                    <div className="flex items-center gap-2">
                      <Link href={`/rooms/${encodeURIComponent(r.rooms.room_code)}/book?draftId=${r.id}`}>
                        <Button variant="outline" size="sm">
                          <FileEdit className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} /> Edit
                        </Button>
                      </Link>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busyId === r.id}
                        onClick={(e) => submitDraft(e, r.id)}
                      >
                        <Send className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} /> Submit
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busyId === r.id}
                        onClick={(e) => deleteDraft(e, r.id)}
                        aria-label="Delete draft"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
