'use client'

import React, { useEffect, useState } from 'react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { FileText, Plus, CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface TemplateItem {
  id: string
  name: string
  owner_unit_id: string
  owner_unit_name: string
  workflow_name: string | null
  version: number
  recipient_title: string
  header_text: string
  body_template: string | null
  footer_text: string
  is_active: boolean
  effective_from: string
  effective_until: string | null
}

interface UnitOption {
  id: string
  name: string
}

interface WorkflowOption {
  id: string
  name: string
  owner_unit_id: string
}

export default function AdminTemplatesPage() {
  const cached = getCachedApiData<{
    templates: TemplateItem[]
    units: UnitOption[]
    workflows: WorkflowOption[]
  }>('/api/admin/templates')

  const [templates, setTemplates] = useState<TemplateItem[]>(() => cached?.templates || [])
  const [units, setUnits] = useState<UnitOption[]>(() => cached?.units || [])
  const [workflows, setWorkflows] = useState<WorkflowOption[]>(() => cached?.workflows || [])
  const [loading, setLoading] = useState(() => !cached)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const [showModal, setShowModal] = useState(false)
  const [name, setName] = useState('')
  const [ownerUnitId, setOwnerUnitId] = useState(() => cached?.units?.[0]?.id || '')
  const [workflowId, setWorkflowId] = useState('')
  const [recipientTitle, setRecipientTitle] = useState('The Head of Department / Director of Students Welfare, RUET')
  const [headerText, setHeaderText] = useState('RAJSHAHI UNIVERSITY OF ENGINEERING & TECHNOLOGY')
  const [bodyTemplate, setBodyTemplate] = useState('')
  const [footerText, setFooterText] = useState('Generated via RUET Campus Room Reservation Portal')
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [effectiveUntil, setEffectiveUntil] = useState('')
  const [activateImmediately, setActivateImmediately] = useState(true)
  const [templateFile, setTemplateFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setError(null)
    try {
      const res = await apiFetch<{
        templates: TemplateItem[]
        units: UnitOption[]
        workflows: WorkflowOption[]
      }>('/api/admin/templates')
      setTemplates(res.templates || [])
      setUnits(res.units || [])
      setWorkflows(res.workflows || [])
      if (res.units?.length > 0) {
        setOwnerUnitId((prev) => prev || res.units[0].id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load templates.')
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      const formData = new FormData()
      formData.append('name', name.trim())
      formData.append('ownerUnitId', ownerUnitId)
      if (workflowId) formData.append('workflowId', workflowId)
      formData.append('recipientTitle', recipientTitle.trim())
      formData.append('headerText', headerText.trim())
      if (bodyTemplate.trim()) formData.append('bodyTemplate', bodyTemplate.trim())
      formData.append('footerText', footerText.trim())
      if (effectiveFrom) formData.append('effectiveFrom', effectiveFrom)
      if (effectiveUntil) formData.append('effectiveUntil', effectiveUntil)
      formData.append('activateImmediately', String(activateImmediately))
      if (templateFile) formData.append('templateFile', templateFile)

      const res = await fetch('/api/admin/templates', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      })
      const text = await res.text()
      const data = text ? JSON.parse(text) : {}
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to save template.')

      setMessage(`Template "${name.trim()}" created (version ${data.template?.version || 1}).`)
      setShowModal(false)
      setName('')
      setTemplateFile(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create template.')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (tpl: TemplateItem) => {
    try {
      await apiFetch(`/api/admin/templates/${tpl.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !tpl.is_active }),
      })
      setMessage(`Template "${tpl.name}" v${tpl.version} ${tpl.is_active ? 'deactivated' : 'activated'}.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle template.')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white flex items-center">
            <FileText className="w-5 h-5 mr-2 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Application letter templates
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Manage versioned official RUET application headers, recipients, and printable PDF templates
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setShowModal(true)}>
          <Plus className="w-4 h-4 mr-1.5" /> New Template Version
        </Button>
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

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading templates...</div>
      ) : (
        <div className="space-y-4">
          {templates.map((t) => (
            <div
              key={t.id}
              className="surface-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base text-slate-900 dark:text-white">
                    {t.name}
                  </span>
                  <Badge variant="info">v{t.version}</Badge>
                  <Badge variant={t.is_active ? 'success' : 'neutral'}>
                    {t.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500">
                  Owner: <strong>{t.owner_unit_name}</strong>
                  {t.workflow_name ? ` • Workflow: ${t.workflow_name}` : ''}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Recipient:</strong> {t.recipient_title}
                </p>
                <p className="text-[11px] text-slate-400">
                  Header: {t.header_text} • Effective from{' '}
                  {new Date(t.effective_from).toLocaleDateString()}
                  {t.effective_until
                    ? ` until ${new Date(t.effective_until).toLocaleDateString()}`
                    : ''}
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => toggleActive(t)}
                className="text-xs flex-shrink-0"
              >
                {t.is_active ? (
                  <>
                    <XCircle className="w-3.5 h-3.5 mr-1" /> Deactivate
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Activate
                  </>
                )}
              </Button>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 max-w-xl w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              Create / Upload Application Template
            </h3>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Template Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Standard Venue Application"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Owner Unit</label>
                  <select
                    value={ownerUnitId}
                    onChange={(e) => setOwnerUnitId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Linked Workflow (Optional)
                </label>
                <select
                  value={workflowId}
                  onChange={(e) => setWorkflowId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="">All unit workflows</option>
                  {workflows
                    .filter((w) => !ownerUnitId || w.owner_unit_id === ownerUnitId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Recipient Title</label>
                <input
                  type="text"
                  required
                  value={recipientTitle}
                  onChange={(e) => setRecipientTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Official Header Text</label>
                <input
                  type="text"
                  required
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Custom Body Wording (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Optional custom introductory wording..."
                  value={bodyTemplate}
                  onChange={(e) => setBodyTemplate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Footer Text</label>
                <input
                  type="text"
                  required
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Effective From</label>
                  <input
                    type="date"
                    value={effectiveFrom}
                    onChange={(e) => setEffectiveFrom(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Effective Until</label>
                  <input
                    type="date"
                    value={effectiveUntil}
                    onChange={(e) => setEffectiveUntil(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Reference File (Optional PDF/Image)
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setTemplateFile(e.target.files?.[0] || null)}
                  className="text-xs"
                />
              </div>

              <label className="flex items-center space-x-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={activateImmediately}
                  onChange={(e) => setActivateImmediately(e.target.checked)}
                />
                <span>Approve and activate immediately</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={saving}>
                  Save Template
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
