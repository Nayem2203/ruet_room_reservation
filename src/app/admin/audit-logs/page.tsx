'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ShieldAlert, History, Search, Download } from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { Button } from '@/frontend/components/ui/button'
import { formatCampusDateTime } from '@/shared/booking/utils'

interface AuditItem {
  id: string
  action: string
  entity_type: string
  entity_id: string
  created_at: string
  ip_address?: string | null
  changes_before: Record<string, unknown> | null
  changes_after: Record<string, unknown> | null
  actor?: { full_name?: string; email_normalized?: string } | null
}

export default function AuditLogsPage() {
  const initialLogs = getCachedApiData<{ logs: AuditItem[] }>('/api/admin/audit-logs')
  const [logs, setLogs] = useState<AuditItem[]>(() => initialLogs?.logs || [])
  const [loading, setLoading] = useState(() => !initialLogs)
  const [error, setError] = useState<string | null>(null)
  const [filterAction, setFilterAction] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams()
    if (filterAction !== 'all') params.set('action', filterAction)
    if (searchQuery.trim()) params.set('q', searchQuery.trim())
    const qs = params.toString()
    const url = `/api/admin/audit-logs${qs ? `?${qs}` : ''}`

    const load = async () => {
      const cached = getCachedApiData<{ logs: AuditItem[] }>(url)
      if (cached && !ignore) {
        setLogs(cached.logs || [])
        setLoading(false)
      } else {
        setLoading(true)
      }
      setError(null)
      try {
        const res = await apiFetch<{ logs: AuditItem[] }>(url)
        if (!ignore) setLogs(res.logs || [])
      } catch (err) {
        if (!ignore && !cached) {
          setError(err instanceof Error ? err.message : 'Unable to load security audit logs.')
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    const delay = searchQuery.trim().length > 0 ? 150 : 0
    const t = window.setTimeout(load, delay)
    return () => {
      ignore = true
      window.clearTimeout(t)
    }
  }, [filterAction, searchQuery])

  const exportCsv = () => {
    const headers = ['timestamp', 'action', 'actor_name', 'actor_email', 'entity_type', 'entity_id', 'changes_after']
    const rows = logs.map((l) => [
      l.created_at,
      l.action,
      `"${l.actor?.full_name || 'System'}"`,
      l.actor?.email_normalized || '',
      l.entity_type,
      l.entity_id,
      `"${JSON.stringify(l.changes_after || {}).replace(/"/g, '""')}"`,
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `ruet_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Auditor Access Only</h1>
        <p className="text-xs text-slate-500 mt-1">{error}</p>
        <Link href="/admin/reports" className="inline-block mt-4">
          <Button variant="outline" size="sm">
            Back to Reports
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/reports"
        className="inline-flex items-center text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8]"
      >
        <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Operational Reports
      </Link>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Security &amp; audit logs
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Immutable PostgreSQL record of state transitions, approval decisions, and administrative changes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search actor, entity, action..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-52"
            />
          </div>

          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold focus:outline-none"
          >
            <option value="all">All Actions</option>
            <option value="booking">Booking Actions</option>
            <option value="organization">Organization Actions</option>
            <option value="role">Role Changes</option>
            <option value="room">Room &amp; Block Changes</option>
            <option value="settings">Settings &amp; Auth</option>
          </select>

          <Button variant="outline" size="sm" onClick={exportCsv} className="text-xs">
            <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading audit logs...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--surface-subtle)] text-xs font-medium text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Timestamp (Asia/Dhaka)</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Payload Diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                      <History className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50" />
                      No audit events found
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => {
                    const expanded = expandedId === log.id
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 align-top">
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                          {formatCampusDateTime(log.created_at)}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                          {log.action}
                        </td>
                        <td className="px-4 py-3 text-slate-800 dark:text-slate-200">
                          <div>{log.actor?.full_name || 'System / Auto'}</div>
                          {log.actor?.email_normalized && (
                            <div className="text-[11px] text-slate-500">
                              {log.actor.email_normalized}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-500 uppercase text-[10px]">
                          <div>{log.entity_type}</div>
                          <div className="text-[10px] text-slate-400">{log.entity_id.slice(0, 8)}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-mono text-[11px] max-w-sm">
                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : log.id)}
                            className="text-left hover:underline"
                          >
                            {expanded
                              ? 'Hide diff'
                              : log.changes_after
                              ? JSON.stringify(log.changes_after).slice(0, 80)
                              : '—'}
                          </button>
                          {expanded && (
                            <div className="mt-2 p-2 rounded bg-slate-100 dark:bg-slate-800 text-[10px] whitespace-pre-wrap break-all">
                              {log.changes_before && (
                                <div className="mb-1">
                                  <strong>Before:</strong> {JSON.stringify(log.changes_before, null, 2)}
                                </div>
                              )}
                              <div>
                                <strong>After:</strong> {JSON.stringify(log.changes_after || {}, null, 2)}
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
