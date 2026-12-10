'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, CheckCheck, Clock, ExternalLink } from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { Button } from '@/frontend/components/ui/button'
import { formatCampusDateTime } from '@/shared/booking/utils'

interface NotificationItem {
  id: string
  event_type: string
  title: string
  body: string
  payload: { request_id?: string; organization_id?: string } | null
  status: string
  read_at: string | null
  created_at: string
}

export default function NotificationsPage() {
  const { user, isLoaded, refresh } = useAuth()
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    () =>
      getCachedApiData<{ notifications: NotificationItem[] }>('/api/notifications')
        ?.notifications ?? []
  )
  const [loading, setLoading] = useState(
    () => !getCachedApiData<{ notifications: NotificationItem[] }>('/api/notifications')
  )
  const [marking, setMarking] = useState(false)

  const load = useCallback(async () => {
    if (!isLoaded) return
    if (!user) {
      setLoading(false)
      return
    }
    try {
      const res = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications')
      setNotifications(res.notifications ?? [])
    } catch {
      setNotifications([])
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

  const markAllRead = async () => {
    setMarking(true)
    try {
      await apiFetch('/api/notifications/read', { method: 'POST' })
      await load()
      await refresh()
    } finally {
      setMarking(false)
    }
  }

  const unreadCount = notifications.filter((n) => !n.read_at).length

  if (isLoaded && !user) {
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
    <div className="min-h-screen bg-[var(--background)] py-8">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between pb-5 border-b border-[var(--border)]">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Notifications</h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {unreadCount > 0 ? `${unreadCount} unread update${unreadCount > 1 ? 's' : ''}` : 'All caught up'}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              disabled={marking}
              onClick={markAllRead}
            >
              <CheckCheck className="w-3.5 h-3.5 mr-1.5 text-[var(--success)]" strokeWidth={1.75} />
              Mark all as read
            </Button>
          )}
        </div>

        <div className="mt-5 space-y-3">
          {loading ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="h-20 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
            ))
          ) : notifications.length === 0 ? (
            <div className="surface-card p-12 text-center border-dashed">
              <Bell className="w-9 h-9 text-slate-400 mx-auto mb-3 opacity-60" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">No notifications yet</p>
              <p className="text-xs text-slate-500 mt-1">Updates on your booking applications and review decisions will appear here.</p>
            </div>
          ) : (
            notifications.map((n) => {
              const isUnread = !n.read_at
              const requestId = n.payload?.request_id
              const orgId = n.payload?.organization_id
              const href = requestId
                ? `/requests/${requestId}`
                : orgId
                ? `/organizations/requests/${orgId}`
                : null

              const content = (
                <div
                  className={`p-4 rounded-lg transition-colors border ${
                    isUnread
                      ? 'bg-[var(--brand-primary-soft)]/50 dark:bg-blue-950/30 border-[#1E5F9A]/40'
                      : 'surface-card opacity-90'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start space-x-3">
                      <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${isUnread ? 'bg-[#0F3A60] dark:bg-[#60A5FA]' : 'bg-transparent'}`} />
                      <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</h2>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{n.body}</p>
                        <div className="flex items-center text-[11px] text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
                          <Clock className="w-3 h-3 mr-1" strokeWidth={1.75} />
                          <span>{formatCampusDateTime(n.created_at)}</span>
                        </div>
                      </div>
                    </div>
                    {href && (
                      <span className="text-xs font-medium text-[#0F3A60] dark:text-[#60A5FA] flex items-center shrink-0">
                        View <ExternalLink className="w-3 h-3 ml-1" strokeWidth={1.75} />
                      </span>
                    )}
                  </div>
                </div>
              )

              return href ? (
                <Link key={n.id} href={href} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A] rounded-lg">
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
