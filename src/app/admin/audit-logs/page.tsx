'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ShieldAlert, History } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { formatCampusDateTime } from '@/lib/booking/utils'

interface AuditItem {
  id: string
  action: string
  entity_type: string
  entity_id: string
  created_at: string
  changes_before: Record<string, unknown> | null
  changes_after: Record<string, unknown> | null
  actor?: { full_name?: string; email_normalized?: string } | null
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditItem[]>([])
  const [loading, setLoading] = useState(true)
  const [authorized, setAuthorized] = useState<boolean | null>(null)
  const [filterAction, setFilterAction] = useState('all')

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const { data: auth } = await supabase.auth.getUser()

      if (!auth.user) {
        setAuthorized(false)
        setLoading(false)
        return
      }

      const { data: roles } = await supabase
        .from('role_assignments')
        .select('role_key')
        .eq('user_id', auth.user.id)
        .is('revoked_at', null)

      const isAuditorOrAdmin = (roles ?? []).some((r) =>
        ['super_admin', 'auditor'].includes((r as { role_key: string }).role_key)
      )

      if (!isAuditorOrAdmin) {
        setAuthorized(false)
        setLoading(false)
        return
      }

      setAuthorized(true)

      const { data } = await supabase
        .from('audit_logs')
        .select('id, action, entity_type, entity_id, created_at, changes_before, changes_after, actor:actor_id(full_name, email_normalized)')
        .order('created_at', { ascending: false })
        .limit(100)

      setLogs((data ?? []) as unknown as AuditItem[])
      setLoading(false)
    }

    load()
  }, [])

  const filteredLogs = logs.filter((log) => {
    if (filterAction === 'all') return true
    return log.action.toLowerCase().includes(filterAction.toLowerCase())
  })

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16">
        <div className="h-64 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      </div>
    )
  }

  if (!authorized) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Auditor Access Only</h1>
        <p className="text-xs text-slate-500 mt-1">Viewing audit records requires super admin or appointed university auditor credentials.</p>
        <Link href="/" className="inline-block mt-4">
          <Button variant="outline" size="sm">Home</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link
          href="/admin/reports"
          className="inline-flex items-center text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8]"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Operational Reports
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-3 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Security & Audit Logs</h1>
            <p className="text-xs text-slate-500 mt-0.5">Immutable record of state transitions, decisions, and administrative changes</p>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold text-slate-500 uppercase">Action Filter:</span>
            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold focus:outline-none"
            >
              <option value="all">All Actions</option>
              <option value="submit">Submissions</option>
              <option value="approve">Approvals</option>
              <option value="reject">Rejections</option>
              <option value="cancel">Cancellations</option>
              <option value="return">Returns for changes</option>
            </select>
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden mt-6">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase text-[10px] text-slate-500 tracking-wider">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Entity Type</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                      <History className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50" />
                      No audit events found
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                        {formatCampusDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                        {log.action}
                      </td>
                      <td className="px-4 py-3 text-slate-800 dark:text-slate-200">
                        {log.actor?.full_name || log.actor?.email_normalized || 'System / Auto'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-500 uppercase text-[10px]">
                        {log.entity_type}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-mono text-[11px] max-w-xs truncate">
                        {log.changes_after ? JSON.stringify(log.changes_after) : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
