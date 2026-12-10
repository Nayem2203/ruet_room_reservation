'use client'

import React, { useEffect, useState } from 'react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { Settings, Mail, RefreshCw, Save, ShieldAlert } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface SettingRow {
  key: string
  value: unknown
  description: string | null
  updated_at: string
}

interface QueueNotification {
  id: string
  channel: string
  event_type: string
  title: string
  status: string
  attempt_count: number
  failure_reason: string | null
  recipient_email: string
  created_at: string
}

export default function AdminSettingsPage() {
  const cachedSettings = getCachedApiData<{ settings: SettingRow[] }>('/api/admin/settings')
  const cachedNotifs = getCachedApiData<{ notifications: QueueNotification[] }>(
    '/api/admin/notifications'
  )

  const [loading, setLoading] = useState(() => !cachedSettings)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const [allowedDomainsText, setAllowedDomainsText] = useState('ruet.ac.bd, student.ruet.ac.bd')
  const [requireVerification, setRequireVerification] = useState(true)
  const [pendingHoldSlot, setPendingHoldSlot] = useState(false)
  const [supportEmail, setSupportEmail] = useState('rooms-support@ruet.ac.bd')

  const [notifications, setNotifications] = useState<QueueNotification[]>(
    () => cachedNotifs?.notifications || []
  )
  const [saving, setSaving] = useState(false)
  const [retrying, setRetrying] = useState(false)

  const load = async () => {
    setError(null)
    try {
      const [settingsRes, notifRes] = await Promise.all([
        apiFetch<{ settings: SettingRow[] }>('/api/admin/settings'),
        apiFetch<{ notifications: QueueNotification[] }>('/api/admin/notifications'),
      ])

      for (const s of settingsRes.settings || []) {
        if (s.key === 'allowed_email_domains' && Array.isArray(s.value)) {
          setAllowedDomainsText(s.value.join(', '))
        } else if (s.key === 'require_institutional_verification') {
          setRequireVerification(Boolean(s.value))
        } else if (s.key === 'pending_requests_hold_slot') {
          setPendingHoldSlot(Boolean(s.value))
        } else if (s.key === 'support_email' && typeof s.value === 'string') {
          setSupportEmail(s.value)
        }
      }

      setNotifications(notifRes.notifications || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Super Admin privileges required.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(t)
  }, [])

  const saveSetting = async (key: string, value: unknown) => {
    setSaving(true)
    setMessage(null)
    setError(null)
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ key, value }),
      })
      setMessage(`Setting "${key}" updated successfully.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save setting.')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    setError(null)
    try {
      const domains = allowedDomainsText
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean)

      await Promise.all([
        apiFetch('/api/admin/settings', {
          method: 'PATCH',
          body: JSON.stringify({ key: 'allowed_email_domains', value: domains }),
        }),
        apiFetch('/api/admin/settings', {
          method: 'PATCH',
          body: JSON.stringify({
            key: 'require_institutional_verification',
            value: requireVerification,
          }),
        }),
        apiFetch('/api/admin/settings', {
          method: 'PATCH',
          body: JSON.stringify({ key: 'pending_requests_hold_slot', value: pendingHoldSlot }),
        }),
        apiFetch('/api/admin/settings', {
          method: 'PATCH',
          body: JSON.stringify({ key: 'support_email', value: supportEmail.trim() }),
        }),
      ])

      setMessage('All governance settings saved to PostgreSQL.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update settings.')
    } finally {
      setSaving(false)
    }
  }

  const handleRetryEmails = async () => {
    setRetrying(true)
    setMessage(null)
    setError(null)
    try {
      const res = await apiFetch<{ processed?: number; sent?: number; failed?: number }>(
        '/api/admin/notifications/retry',
        { method: 'POST' }
      )
      setMessage(
        `Email queue processed (${res.processed ?? 0} checked, ${res.sent ?? 0} sent, ${res.failed ?? 0} failed).`
      )
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process email queue.')
    } finally {
      setRetrying(false)
    }
  }

  if (loading) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading settings...</div>
  }

  if (error && notifications.length === 0 && !allowedDomainsText) {
    return (
      <div className="max-w-md mx-auto py-20 text-center">
        <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <p className="text-sm font-bold text-slate-900 dark:text-white">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-[var(--border)] pb-4">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white flex items-center">
          <Settings className="w-5 h-5 mr-2 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Platform governance settings
        </h1>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
          Configure RUET email allowlist, verification policies, slot-hold rules, and inspect outgoing notification queue
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-xs text-emerald-700 dark:text-emerald-300">
          {message}
        </div>
      )}

      {/* Governance Form */}
      <form
        onSubmit={handleSaveAll}
        className="surface-card p-6 space-y-5"
      >
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Allowed university email domains (comma-separated)
          </label>
          <input
            type="text"
            value={allowedDomainsText}
            onChange={(e) => setAllowedDomainsText(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-sm font-mono-code"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Only accounts matching these institutional suffixes are permitted during signup.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Support contact email
          </label>
          <input
            type="email"
            value={supportEmail}
            onChange={(e) => setSupportEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-sm"
          />
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <label className="flex items-center space-x-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={requireVerification}
              onChange={(e) => {
                setRequireVerification(e.target.checked)
                saveSetting('require_institutional_verification', e.target.checked)
              }}
            />
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Require institutional verification before booking submission (recommended)
            </span>
          </label>

          <label className="flex items-center space-x-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={pendingHoldSlot}
              onChange={(e) => {
                setPendingHoldSlot(e.target.checked)
                saveSetting('pending_requests_hold_slot', e.target.checked)
              }}
            />
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Allow pending requests to tentatively block overlapping slots
            </span>
          </label>
        </div>

        <Button type="submit" variant="primary" size="md" isLoading={saving}>
          <Save className="w-4 h-4 mr-1.5" /> Save Policy Settings
        </Button>
      </form>

      {/* Email Queue Monitor */}
      <div className="surface-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center">
              <Mail className="w-4 h-4 mr-2 text-[#1D4ED8]" /> Notification Delivery Queue
            </h2>
            <p className="text-xs text-slate-500">
              Recent in-app &amp; SMTP email notifications with retry backoff state
            </p>
          </div>
          <Button variant="outline" size="sm" isLoading={retrying} onClick={handleRetryEmails}>
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Process / Retry Email Queue Now
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Event &amp; Title</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Attempts</th>
                <th className="px-4 py-3">Error / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No notifications queued yet
                  </td>
                </tr>
              ) : (
                notifications.map((n) => (
                  <tr key={n.id}>
                    <td className="px-4 py-3 font-mono uppercase text-[10px]">{n.channel}</td>
                    <td className="px-4 py-3">{n.recipient_email}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                      <div className="text-[11px] text-slate-400">{n.event_type}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          n.status === 'sent'
                            ? 'success'
                            : n.status === 'failed'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {n.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{n.attempt_count}</td>
                    <td className="px-4 py-3 text-red-500 max-w-xs truncate">
                      {n.failure_reason || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
