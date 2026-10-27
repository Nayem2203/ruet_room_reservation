'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, CheckCheck, Clock, ExternalLink } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { formatCampusDateTime } from '@/lib/booking/utils'

interface NotificationItem {
  id: string
  event_type: string
  title: string
  body: string
  payload: { request_id?: string } | null
  status: string
  read_at: string | null
  created_at: string
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [signedIn, setSignedIn] = useState(true)
  const [marking, setMarking] = useState(false)

  const load = async () => {
    const supabase = createClient()
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) {
      setSignedIn(false)
      setLoading(false)
      return
    }

    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('recipient_user_id', auth.user.id)
      .order('created_at', { ascending: false })

    setNotifications((data ?? []) as unknown as NotificationItem[])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const markAllRead = async () => {
    setMarking(true)
    const supabase = createClient()
    const { data: auth } = await supabase.auth.getUser()
    if (auth.user) {
      await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString(), status: 'sent' } as never)
        .eq('recipient_user_id', auth.user.id)
        .is('read_at', null)
      await load()
    }
    setMarking(false)
  }

  const unreadCount = notifications.filter((n) => !n.read_at).length

  if (!loading && !signedIn) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Sign in to view notifications</h1>
        <Link href="/login?next=/notifications" className="inline-block mt-4">
          <Button variant="primary" size="md">Sign in</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Notifications</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {unreadCount > 0 ? `${unreadCount} unread update${unreadCount > 1 ? 's' : ''}` : 'All caught up'}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              disabled={marking}
              onClick={markAllRead}
              className="text-xs"
            >
              <CheckCheck className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
              Mark all as read
            </Button>
          )}
        </div>

        <div className="mt-6 space-y-3">
          {loading ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="h-20 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
            ))
          ) : notifications.length === 0 ? (
            <div className="p-12 text-center rounded-2xl glass-card border border-dashed border-slate-300 dark:border-slate-700">
              <Bell className="w-10 h-10 text-slate-400 mx-auto mb-3 opacity-50" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">No notifications yet</p>
              <p className="text-xs text-slate-500 mt-1">Updates on your booking applications and review decisions will appear here.</p>
            </div>
          ) : (
            notifications.map((n) => {
              const isUnread = !n.read_at
              const requestId = n.payload?.request_id

              const content = (
                <div
                  className={`p-4 rounded-2xl transition-all border ${
                    isUnread
                      ? 'bg-blue-50/60 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900 shadow-sm'
                      : 'glass-card border-slate-200/70 dark:border-slate-800/80 opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start space-x-3">
                      <div className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${isUnread ? 'bg-[#1D4ED8]' : 'bg-transparent'}`} />
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</h2>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{n.body}</p>
                        <div className="flex items-center text-[10px] text-slate-500 mt-2">
                          <Clock className="w-3 h-3 mr-1" />
                          <span>{formatCampusDateTime(n.created_at)}</span>
                        </div>
                      </div>
                    </div>
                    {requestId && (
                      <span className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] flex items-center shrink-0">
                        View <ExternalLink className="w-3 h-3 ml-1" />
                      </span>
                    )}
                  </div>
                </div>
              )

              return requestId ? (
                <Link key={n.id} href={`/requests/${requestId}`} className="block focus:outline-none focus:ring-2 focus:ring-[#2563EB] rounded-2xl">
                  {content}
                </Link>
              ) : (
                <div key={n.id}>{content}</div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
