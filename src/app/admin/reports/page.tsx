'use client'

import React, { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import {
  BarChart3,
  Building2,
  CalendarCheck,
  Clock,
  Download,
  ShieldAlert,
  Users
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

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
  const [loading, setLoading] = useState(true)
  const [authorized, setAuthorized] = useState<boolean | null>(null)
  const [data, setData] = useState<ReportSummary | null>(null)
  const [rawRequests, setRawRequests] = useState<RawRequest[]>([])
  const [period, setPeriod] = useState<'30' | '90' | 'all'>('30')
  const [mountedTime, setMountedTime] = useState<number | null>(null)

  useEffect(() => {
    setMountedTime(Date.now())
    const load = async () => {

      const supabase = createClient()
      const { data: auth } = await supabase.auth.getUser()

      if (!auth.user) {
        setAuthorized(false)
        setLoading(false)
        return
      }

      // Check role
      const { data: roles } = await supabase
        .from('role_assignments')
        .select('role_key, scope_type, scope_id')
        .eq('user_id', auth.user.id)
        .is('revoked_at', null)

      const isAdmin = (roles ?? []).some((r) =>
        ['super_admin', 'department_admin', 'facility_admin', 'auditor'].includes(
          (r as { role_key: string }).role_key
        )
      )

      if (!isAdmin) {
        setAuthorized(false)
        setLoading(false)
        return
      }

      setAuthorized(true)

      // Query booking requests and rooms
      const [reqRes, roomRes] = await Promise.all([
        supabase
          .from('booking_requests')
          .select('id, request_code, status, room_id, start_at, end_at, created_at, room_owner_snapshot, rooms(name, room_code)')
          .order('created_at', { ascending: false }),
        supabase.from('rooms').select('id, is_active, booking_enabled'),
      ])

      const requests = (reqRes.data ?? []) as unknown as RawRequest[]
      setRawRequests(requests)

      const rooms = roomRes.data ?? []
      const totalRooms = rooms.length
      const activeRooms = rooms.filter((r) => r.is_active && r.booking_enabled).length

      // Compute statistics
      const approvedCount = requests.filter((r) => r.status === 'approved').length
      const pendingCount = requests.filter((r) => ['submitted', 'under_review'].includes(r.status)).length
      const rejectedCount = requests.filter((r) => r.status === 'rejected').length
      const cancelledCount = requests.filter((r) => r.status === 'cancelled').length

      // Unit breakdown
      const unitMap = new Map<string, { total: number; approved: number }>()
      requests.forEach((r) => {
        const unit = r.room_owner_snapshot?.unit_name || 'Central'
        const existing = unitMap.get(unit) || { total: 0, approved: 0 }
        existing.total += 1
        if (r.status === 'approved') existing.approved += 1
        unitMap.set(unit, existing)
      })

      const unitBreakdown = Array.from(unitMap.entries()).map(([unitName, stats]) => ({
        unitName,
        total: stats.total,
        approved: stats.approved,
      }))

      // Room usage
      const roomMap = new Map<string, { code: string; name: string; count: number }>()
      requests.forEach((r) => {
        if (!r.rooms) return
        const key = r.rooms.room_code
        const existing = roomMap.get(key) || { code: key, name: r.rooms.name, count: 0 }
        existing.count += 1
        roomMap.set(key, existing)
      })

      const roomUsage = Array.from(roomMap.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 8)
        .map((item) => ({
          roomCode: item.code,
          roomName: item.name,
          count: item.count,
        }))

      setData({
        totalRequests: requests.length,
        approvedCount,
        pendingCount,
        rejectedCount,
        cancelledCount,
        totalRooms,
        activeRooms,
        unitBreakdown,
        roomUsage,
      })

      setLoading(false)
    }

    load()
  }, [])

  // Filter requests based on selected period
  const filteredRequests = useMemo(() => {
    if (period === 'all' || !mountedTime) return rawRequests
    const days = period === '30' ? 30 : 90
    const cutoff = new Date(mountedTime - days * 86400000).toISOString()
    return rawRequests.filter((r) => r.created_at >= cutoff)
  }, [rawRequests, period, mountedTime])


  const exportCSV = () => {
    const headers = ['Request Code', 'Status', 'Room Code', 'Room Name', 'Owner Unit', 'Start Time', 'End Time', 'Created At']
    const rows = filteredRequests.map((r) => [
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
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="h-64 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      </div>
    )
  }

  if (!authorized) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Admin Privileges Required</h1>
        <p className="text-xs text-slate-500 mt-1">This report is restricted to designated university administrators and auditors.</p>
        <Link href="/" className="inline-block mt-4">
          <Button variant="outline" size="sm">Home</Button>
        </Link>
      </div>
    )
  }

  const cancellationRate = data && data.totalRequests > 0
    ? ((data.cancelledCount / data.totalRequests) * 100).toFixed(1)
    : '0.0'

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Operational Reports</h1>
            <p className="text-xs text-slate-500 mt-1">
              Facility allocation metrics, unit distribution, and schedule audit data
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
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mt-6">
            <div className="glass-card rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center">
                <BarChart3 className="w-3.5 h-3.5 mr-1 text-[#1D4ED8]" /> Total Requests
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{data.totalRequests}</div>
            </div>

            <div className="glass-card rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center">
                <CalendarCheck className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Confirmed
              </div>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-2">{data.approvedCount}</div>
            </div>

            <div className="glass-card rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center">
                <Clock className="w-3.5 h-3.5 mr-1 text-amber-600" /> Pending Review
              </div>
              <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-2">{data.pendingCount}</div>
            </div>

            <div className="glass-card rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Cancellations</div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                {cancellationRate}%
                <span className="text-xs font-normal text-slate-500 ml-1.5">({data.cancelledCount})</span>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center">
                <Building2 className="w-3.5 h-3.5 mr-1 text-[#0F766E]" /> Bookable Rooms
              </div>
              <div className="text-2xl font-black text-[#0F766E] dark:text-[#2DD4BF] mt-2">
                {data.activeRooms}
                <span className="text-xs font-normal text-slate-500 ml-1.5">/ {data.totalRooms}</span>
              </div>
            </div>
          </div>
        )}

        {/* Tables */}
        {data && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
            {/* Unit Breakdown */}
            <section className="glass-card rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Requests by Academic / Facility Unit</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase text-[10px] text-slate-500 tracking-wider">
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
                        <td colSpan={4} className="px-3 py-6 text-center text-slate-500">No requests filed yet</td>
                      </tr>
                    ) : (
                      data.unitBreakdown.map((u) => {
                        const rate = u.total > 0 ? ((u.approved / u.total) * 100).toFixed(0) : '0'
                        return (
                          <tr key={u.unitName}>
                            <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-200">{u.unitName}</td>
                            <td className="px-3 py-2.5 text-center">{u.total}</td>
                            <td className="px-3 py-2.5 text-center text-emerald-600 font-semibold">{u.approved}</td>
                            <td className="px-3 py-2.5 text-right font-mono">{rate}%</td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Room Usage Top List */}
            <section className="glass-card rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Most Requested Facilities</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase text-[10px] text-slate-500 tracking-wider">
                    <tr>
                      <th className="px-3 py-2">Facility</th>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2 text-right">Applications</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.roomUsage.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-3 py-6 text-center text-slate-500">No facility booking activity</td>
                      </tr>
                    ) : (
                      data.roomUsage.map((r) => (
                        <tr key={r.roomCode}>
                          <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-200">{r.roomName}</td>
                          <td className="px-3 py-2.5 font-mono text-slate-500">{r.roomCode}</td>
                          <td className="px-3 py-2.5 text-right font-bold text-[#1D4ED8] dark:text-[#60A5FA]">{r.count}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Audit Log Quick Access */}
        <div className="mt-8 p-6 rounded-2xl glass-card border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Security & Audit Trail</h3>
            <p className="text-xs text-slate-500 mt-0.5">View immutable record of privileged state changes, review actions, and overrides.</p>
          </div>
          <Link href="/admin/audit-logs">
            <Button variant="outline" size="sm" className="text-xs">
              View Audit Logs
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
