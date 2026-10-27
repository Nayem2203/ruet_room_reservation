'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Inbox, Shield } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { callRpc } from '@/lib/supabase/rpc'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { STATUS_META, formatCampusDateTime, type RequestStatus } from '@/lib/booking/utils'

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
  canAct: boolean
}

export default function ApprovalsPage() {
  const [rows, setRows] = useState<QueueRow[]>([])
  const [loading, setLoading] = useState(true)
  const [signedIn, setSignedIn] = useState(true)
  const [isApprover, setIsApprover] = useState<boolean | null>(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) {
        setSignedIn(false)
        setLoading(false)
        return
      }

      // Check user role
      const { data: roles } = await supabase
        .from('role_assignments')
        .select('role_key')
        .eq('user_id', auth.user.id)
        .is('revoked_at', null)

      const approver = (roles ?? []).some((r: { role_key: string }) =>
        ['approver', 'department_admin', 'facility_admin', 'super_admin'].includes(r.role_key)
      )
      setIsApprover(approver)

      if (!approver) {
        setLoading(false)
        return
      }

      const { data } = await supabase
        .from('booking_requests')
        .select('id, request_code, event_title, status, booking_mode, start_at, submitted_at, current_step_order, applicant_contact_snapshot, organization_snapshot, rooms(name, room_code)')
        .in('status', ['submitted', 'under_review'])
        .order('submitted_at', { ascending: true })

      const list = (data ?? []) as unknown as Omit<QueueRow, 'canAct'>[]
      const checked = await Promise.all(
        list.map(async (r) => {
          const res = await callRpc<boolean>('can_act_on_request', { p_request_id: r.id })
          return { ...r, canAct: res.data === true }
        })
      )
      setRows(checked)
      setLoading(false)
    }
    load()
  }, [])

  const visible = rows.filter((r) => showAll || r.canAct)
  const mineCount = rows.filter((r) => r.canAct).length

  if (!loading && !signedIn) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Sign in to review requests</h1>
        <Link href="/login?next=/approvals" className="inline-block mt-5"><Button variant="primary" size="md">Sign in</Button></Link>
      </div>
    )
  }

  if (!loading && isApprover === false) {
    return (
      <div className="min-h-screen bg-ambient-glow py-20">
        <div className="max-w-md mx-auto px-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-sm">
            <Shield className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Approver Queue Restricted</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
            This review queue is designated exclusively for appointed departmental heads, lab in-charges, and university authorities. Your profile is currently registered as a general applicant.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/my-requests">
              <Button variant="primary" size="md">Go to My Bookings</Button>
            </Link>
            <Link href="/rooms">
              <Button variant="outline" size="md">Browse Rooms</Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }


  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Approvals</h1>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="rounded" />
            Show requests waiting on others
          </label>
        </div>
        {!loading && <p className="text-xs text-slate-500 mt-1">{mineCount} waiting for you</p>}

        <div className="mt-5 space-y-3">
          {loading ? (
            [0, 1].map((i) => <div key={i} className="h-24 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />)
          ) : visible.length === 0 ? (
            <div className="p-12 text-center rounded-2xl glass-card border border-dashed border-slate-300 dark:border-slate-700">
              <Inbox className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Queue is empty</p>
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
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                      {r.rooms?.name} · {r.booking_mode === 'organization' ? r.organization_snapshot?.name : r.applicant_contact_snapshot?.full_name}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <Badge variant={STATUS_META[r.status].variant} icon={false}>{STATUS_META[r.status].label}</Badge>
                    {r.canAct && <Badge variant="warning" icon={false}>Your turn</Badge>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-slate-500">
                  <span>{formatCampusDateTime(r.start_at)}</span>
                  <span className="font-mono">{r.request_code}</span>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
