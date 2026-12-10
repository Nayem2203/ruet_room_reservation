'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  BarChart3,
  Building2,
  CalendarCheck,
  Clock,
  Download,
  ShieldAlert,
  Wrench,
} from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface ReportSummary {
  totalRequests: number
  approvedCount: number
  pendingCount: number
  rejectedCount: number
  cancelledCount: number
  totalRooms: number
  activeRooms: number
  unitBreakdown: { unitName: string; total: number; approved: number }[]
  roomUsage: { roomCode: string; roomName: string; count: number }[]
  pendingDetails: {
    id: string
    requestCode: string
    roomName: string
    roomCode: string
    hoursPending: number
  }[]
  inventorySummary: {
    facility_name: string
    category: string
    room_count: number
    total_units: number
    degraded_count: number
  }[]
}

interface RawRequest {
  id: string
  request_code: string
  status: string
  room_id: string
  start_at: string
  end_at: string
  created_at: string
  room_owner_snapshot: { unit_name?: string } | null
  rooms: { name: string; room_code: string } | null
}

export default function OperationalReportsPage() {
  const initialCached = getCachedApiData<{
    scope: 'global' | 'scoped'
    summary: ReportSummary
    requests: RawRequest[]
  }>('/api/admin/reports?period=30')

  const [loading, setLoading] = useState(() => !initialCached)
  const [error, setError] = useState<string | null>(null)
  const [scope, setScope] = useState<'global' | 'scoped'>(() => initialCached?.scope || 'global')
  const [data, setData] = useState<ReportSummary | null>(() => initialCached?.summary ?? null)
  const [rawRequests, setRawRequests] = useState<RawRequest[]>(
    () => initialCached?.requests || []
  )
  const [period, setPeriod] = useState<'30' | '90' | 'all'>('30')

  useEffect(() => {
    let ignore = false
    const url = `/api/admin/reports?period=${period}`
    const load = async () => {
      const cached = getCachedApiData<{
        scope: 'global' | 'scoped'
        summary: ReportSummary
        requests: RawRequest[]
      }>(url)
      if (cached && !ignore) {
        setScope(cached.scope)
        setData(cached.summary)
        setRawRequests(cached.requests || [])
        setLoading(false)
      } else {
        setLoading(true)
      }
      setError(null)
      try {
        const res = await apiFetch<{
          scope: 'global' | 'scoped'
          summary: ReportSummary
          requests: RawRequest[]
        }>(url)
        if (!ignore) {
          setScope(res.scope)
          setData(res.summary)
          setRawRequests(res.requests || [])
        }
      } catch (err) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'Unable to load operational reports.')
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => {
      ignore = true
    }
  }, [period])

  const exportCSV = () => {
    const headers = [
      'Request Code',
      'Status',
      'Room Code',
      'Room Name',
      'Owner Unit',
      'Start Time',
      'End Time',
      'Created At',
    ]
    const rows = rawRequests.map((r) => [
      r.request_code,
      r.status,
      r.rooms?.room_code || '',
      `"${r.rooms?.name || ''}"`,
      `"${r.room_owner_snapshot?.unit_name || ''}"`,
      r.start_at,
      r.end_at,
      r.created_at,
    ])
    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `ruet_room_reports_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="h-64 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Reports Unavailable</h1>
        <p className="text-xs text-slate-500 mt-1">{error}</p>
        <Link href="/" className="inline-block mt-4">
          <Button variant="outline" size="sm">
            Home
          </Button>
        </Link>
      </div>
    )
  }

  const cancellationRate =
    data && data.totalRequests > 0
      ? ((data.cancelledCount / data.totalRequests) * 100).toFixed(1)
      : '0.0'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant={scope === 'global' ? 'info' : 'warning'}>
              {scope === 'global' ? 'Global University Report' : 'Scoped Unit Report'}
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Operational reports
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Facility allocation metrics, pending SLA queue, and equipment readiness summary
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as '30' | '90' | 'all')}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold focus:outline-none"
          >
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="all">All time</option>
          </select>
          <Button variant="outline" size="sm" onClick={exportCSV} className="text-xs">
            <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Metric Cards */}
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="surface-card p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center">
              <BarChart3 className="w-3.5 h-3.5 mr-1 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Total requests
            </div>
            <div className="text-2xl font-semibold text-slate-900 dark:text-white mt-2 tabular-nums">
              {data.totalRequests}
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center">
              <CalendarCheck className="w-3.5 h-3.5 mr-1 text-[var(--success)]" strokeWidth={1.75} /> Confirmed
            </div>
            <div className="text-2xl font-semibold text-[var(--success)] mt-2 tabular-nums">
              {data.approvedCount}
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center">
              <Clock className="w-3.5 h-3.5 mr-1 text-[var(--warning)]" strokeWidth={1.75} /> Pending review
            </div>
            <div className="text-2xl font-semibold text-[var(--warning)] mt-2 tabular-nums">
              {data.pendingCount}
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Cancellations
            </div>
            <div className="text-2xl font-semibold text-slate-900 dark:text-white mt-2 tabular-nums">
              {cancellationRate}%
              <span className="text-xs font-normal text-slate-500 ml-1.5">
                ({data.cancelledCount})
              </span>
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center">
              <Building2 className="w-3.5 h-3.5 mr-1 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Bookable rooms
            </div>
            <div className="text-2xl font-semibold text-[#0F3A60] dark:text-[#60A5FA] mt-2 tabular-nums">
              {data.activeRooms}
              <span className="text-xs font-normal text-slate-500 ml-1.5">/ {data.totalRooms}</span>
            </div>
          </div>
        </div>
      )}

      {/* Breakdown & Most Requested */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="surface-card p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              Requests by academic / facility unit
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--surface-subtle)] text-xs font-medium text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Unit Name</th>
                    <th className="px-3 py-2 text-center">Requests</th>
                    <th className="px-3 py-2 text-center">Approved</th>
                    <th className="px-3 py-2 text-right">Approval Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.unitBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                        No requests filed yet
                      </td>
                    </tr>
                  ) : (
                    data.unitBreakdown.map((u) => {
                      const rate = u.total > 0 ? ((u.approved / u.total) * 100).toFixed(0) : '0'
                      return (
                        <tr key={u.unitName}>
                          <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                            {u.unitName}
                          </td>
                          <td className="px-3 py-2.5 text-center">{u.total}</td>
                          <td className="px-3 py-2.5 text-center text-emerald-600 font-semibold">
                            {u.approved}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">{rate}%</td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="surface-card p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              Most requested facilities
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--surface-subtle)] text-xs font-medium text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Facility</th>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2 text-right">Applications</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.roomUsage.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-6 text-center text-slate-500">
                        No facility booking activity
                      </td>
                    </tr>
                  ) : (
                    data.roomUsage.map((r) => (
                      <tr key={r.roomCode}>
                        <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                          {r.roomName}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-500">{r.roomCode}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                          {r.count}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Pending Wait Times & Equipment Inventory */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="surface-card p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center">
              <Clock className="w-4 h-4 mr-2 text-[var(--warning)]" strokeWidth={1.75} /> Pending approvals wait-time
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--surface-subtle)] text-xs font-medium text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Request</th>
                    <th className="px-3 py-2">Room</th>
                    <th className="px-3 py-2 text-right">Waiting</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.pendingDetails.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-6 text-center text-slate-500">
                        No pending requests waiting in queue
                      </td>
                    </tr>
                  ) : (
                    data.pendingDetails.map((p) => (
                      <tr key={p.id}>
                        <td className="px-3 py-2 font-mono font-semibold text-[#1D4ED8]">
                          <Link href={`/requests/${p.id}`} className="hover:underline">
                            {p.requestCode}
                          </Link>
                        </td>
                        <td className="px-3 py-2">
                          {p.roomName} ({p.roomCode})
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-amber-700 dark:text-amber-400">
                          {p.hoursPending}h
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="surface-card p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center">
              <Wrench className="w-4 h-4 mr-2 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Facility inventory readiness
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--surface-subtle)] text-xs font-medium text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Equipment</th>
                    <th className="px-3 py-2 text-center">Rooms</th>
                    <th className="px-3 py-2 text-center">Total Units</th>
                    <th className="px-3 py-2 text-right">Degraded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.inventorySummary.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                        No inventory data
                      </td>
                    </tr>
                  ) : (
                    data.inventorySummary.map((item) => (
                      <tr key={item.facility_name}>
                        <td className="px-3 py-2 font-semibold">{item.facility_name}</td>
                        <td className="px-3 py-2 text-center">{item.room_count}</td>
                        <td className="px-3 py-2 text-center">{item.total_units}</td>
                        <td className="px-3 py-2 text-right">
                          {item.degraded_count > 0 ? (
                            <Badge variant="warning">{item.degraded_count}</Badge>
                          ) : (
                            <span className="text-emerald-600 font-semibold">0</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
