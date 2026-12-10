'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Inbox, Shield } from 'lucide-react'
import { apiFetch, ApiClientError, getCachedApiData } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'
import { StatusBadge } from '@/frontend/components/ui/StatusBadge'
import { formatCampusDateTime, type RequestStatus } from '@/shared/booking/utils'

interface QueueRow {
  id: string
  request_code: string
  event_title: string
  status: RequestStatus
  booking_mode: 'individual' | 'organization'
  start_at: string
  submitted_at: string | null
  current_step_order: number
  applicant_contact_snapshot: { full_name?: string } | null
  organization_snapshot: { name: string } | null
  rooms: { name: string; room_code: string } | null
  payment_status?: 'not_required' | 'pending_upload' | 'submitted' | 'verified'
  canAct: boolean
}

export function ApprovalsQueueView({ embeddedInAdmin = false }: { embeddedInAdmin?: boolean }) {
  const { user, isLoaded, isSuperAdmin } = useAuth()
  const [rows, setRows] = useState<QueueRow[]>(
    () => getCachedApiData<{ requests: QueueRow[] }>('/api/approvals')?.requests ?? []
  )
  const [loading, setLoading] = useState(
    () => !getCachedApiData<{ requests: QueueRow[] }>('/api/approvals')
  )
  const [isApprover, setIsApprover] = useState<boolean | null>(() =>
    getCachedApiData<{ requests: QueueRow[] }>('/api/approvals') ? true : null
  )
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    if (!isLoaded) return
    const load = async () => {
      if (!user) {
        await Promise.resolve()
        setLoading(false)
        return
      }
      try {
        const res = await apiFetch<{ requests: QueueRow[] }>('/api/approvals')
        setRows(res.requests ?? [])
        setIsApprover(true)
      } catch (err: unknown) {
        if (err instanceof ApiClientError && err.statusCode === 403) {
          setIsApprover(false)
        }
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [isLoaded, user])

  const mineCount = rows.filter((r) => r.canAct).length
  const effectiveShowAll = showAll || (isSuperAdmin && mineCount === 0)
  const visible = rows.filter((r) => effectiveShowAll || r.canAct)

  if (isLoaded && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Sign in to review requests</h1>
        <Link href={`/login?next=${embeddedInAdmin ? '/admin/approvals' : '/approvals'}`} className="inline-block mt-5">
          <Button variant="primary" size="md">Sign in</Button>
        </Link>
      </div>
    )
  }

  if (!loading && isApprover === false) {
    const restrictedCard = (
      <div className="surface-card max-w-md mx-auto p-8 text-center">
        <div className="w-12 h-12 rounded-lg bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning)] flex items-center justify-center mx-auto mb-4">
          <Shield className="w-6 h-6" strokeWidth={1.75} />
        </div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Approver queue restricted</h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
          This review queue is designated exclusively for appointed departmental heads, facility admins, and authorized approvers.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/my-requests">
            <Button variant="primary" size="md">Go to my requests</Button>
          </Link>
          <Link href="/rooms">
            <Button variant="outline" size="md">Browse rooms</Button>
          </Link>
        </div>
      </div>
    )

    if (embeddedInAdmin) {
      return <div className="py-10">{restrictedCard}</div>
    }

    return <div className="min-h-screen bg-[var(--background)] py-16">{restrictedCard}</div>
  }

  const content = (
    <div className={embeddedInAdmin ? 'space-y-5' : ''}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">Approvals queue</h1>
          {!loading && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {isSuperAdmin && mineCount === 0
                ? `${rows.length} active campus requests (Super Admin oversight — read-only)`
                : `${mineCount} awaiting your review`}
            </p>
          )}
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={effectiveShowAll}
            disabled={isSuperAdmin && mineCount === 0}
            onChange={(e) => setShowAll(e.target.checked)}
            className="rounded"
          />
          Show requests waiting on others
        </label>
      </div>

      {isSuperAdmin && mineCount === 0 && !loading && (
        <div className="mt-4 p-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-xs text-slate-600 dark:text-slate-300">
          Super Admin oversight mode (read-only): Bookings are approved by DSW Office Admin (central venues), Departmental Admins (department rooms), or Auditorium/Cafeteria Teacher Reviewers.
        </div>
      )}

      <div className="mt-5 space-y-3">
        {loading ? (
          [0, 1].map((i) => <div key={i} className="h-24 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />)
        ) : visible.length === 0 ? (
          <div className="surface-card p-12 text-center border-dashed">
            <Inbox className="w-9 h-9 text-slate-400 mx-auto mb-3" strokeWidth={1.75} />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Queue is empty</p>
          </div>
        ) : (
          visible.map((r) => (
            <Link
              key={r.id}
              href={`/requests/${r.id}`}
              className="block surface-card surface-card-interactive p-4 sm:p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">{r.event_title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                    {r.rooms?.name} · {r.booking_mode === 'organization' ? r.organization_snapshot?.name : r.applicant_contact_snapshot?.full_name}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <StatusBadge status={r.status} />
                  {r.canAct && <Badge variant="warning">Your turn</Badge>}
                  {!r.canAct && r.payment_status === 'pending_upload' && (
                    <Badge variant="neutral">Awaiting bank receipt</Badge>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 pt-3 border-t border-[var(--border)] text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>{formatCampusDateTime(r.start_at)}</span>
                <span className="font-mono-code">{r.request_code}</span>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  )

  if (embeddedInAdmin) {
    return content
  }

  return (
    <div className="min-h-screen bg-[var(--background)] py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">{content}</div>
    </div>
  )
}
