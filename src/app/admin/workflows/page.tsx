'use client'

import React, { useEffect, useState } from 'react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { GitBranch, Plus, Trash2, CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface WorkflowStep {
  id?: string
  stepOrder: number
  stepName: string
  approverRoleKey: 'department_admin' | 'facility_admin' | 'approver' | 'super_admin'
  approverScopeUnitId: string | null
  requiredApprovalCount: number
  canReturnForChanges: boolean
  canReject: boolean
}

interface RawWorkflowStep {
  id: string
  step_order: number
  step_name: string
  approver_role_key: 'department_admin' | 'facility_admin' | 'approver' | 'super_admin'
  approver_scope_unit_id: string | null
  required_approval_count: number
  can_return_for_changes: boolean
  can_reject: boolean
}

interface WorkflowItem {
  id: string
  name: string
  owner_unit_id: string
  owner_unit_name: string
  is_active: boolean
  version: number
  steps: RawWorkflowStep[]
}

interface UnitOption {
  id: string
  name: string
  unit_type: string
}

export default function AdminWorkflowsPage() {
  const cached = getCachedApiData<{ workflows: WorkflowItem[]; units: UnitOption[] }>(
    '/api/admin/workflows'
  )
  const [workflows, setWorkflows] = useState<WorkflowItem[]>(() => cached?.workflows || [])
  const [units, setUnits] = useState<UnitOption[]>(() => cached?.units || [])
  const [loading, setLoading] = useState(() => !cached)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [ownerUnitId, setOwnerUnitId] = useState(() => cached?.units?.[0]?.id || '')
  const [steps, setSteps] = useState<WorkflowStep[]>([
    {
      stepOrder: 1,
      stepName: 'Departmental Initial Review',
      approverRoleKey: 'department_admin',
      approverScopeUnitId: null,
      requiredApprovalCount: 1,
      canReturnForChanges: true,
      canReject: true,
    },
  ])
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setError(null)
    try {
      const res = await apiFetch<{ workflows: WorkflowItem[]; units: UnitOption[] }>(
        '/api/admin/workflows'
      )
      setWorkflows(res.workflows || [])
      setUnits(res.units || [])
      if (res.units?.length > 0) {
        setOwnerUnitId((prev) => prev || res.units[0].id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workflows.')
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

  const addStep = () => {
    setSteps((prev) => [
      ...prev,
      {
        stepOrder: prev.length + 1,
        stepName: `Approval Stage ${prev.length + 1}`,
        approverRoleKey: 'facility_admin',
        approverScopeUnitId: null,
        requiredApprovalCount: 1,
        canReturnForChanges: true,
        canReject: true,
      },
    ])
  }

  const removeStep = (index: number) => {
    setSteps((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((s, idx) => ({ ...s, stepOrder: idx + 1 }))
    )
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    setError(null)
    try {
      await apiFetch('/api/admin/workflows', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          ownerUnitId,
          steps,
        }),
      })
      setMessage(`Workflow "${name.trim()}" created successfully.`)
      setShowCreate(false)
      setName('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workflow.')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (wf: WorkflowItem) => {
    try {
      await apiFetch(`/api/admin/workflows/${wf.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !wf.is_active }),
      })
      setMessage(`Workflow "${wf.name}" ${wf.is_active ? 'deactivated' : 'activated'}.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update workflow.')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white flex items-center">
            <GitBranch className="w-5 h-5 mr-2 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Approval workflows
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Configure multi-step routing chains and role scopes for departmental and central venues
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4 mr-1.5" /> New Workflow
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
        <div className="py-12 text-center text-sm text-slate-500">Loading workflows...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {workflows.map((wf) => (
            <div
              key={wf.id}
              className="surface-card p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-bold text-base text-slate-900 dark:text-white">{wf.name}</h2>
                  <p className="text-xs text-slate-500">
                    Unit: {wf.owner_unit_name} · Version {wf.version}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={wf.is_active ? 'success' : 'neutral'}>
                    {wf.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleActive(wf)}
                    className="text-xs h-7 px-2.5"
                  >
                    {wf.is_active ? (
                      <>
                        <XCircle className="w-3.5 h-3.5 mr-1" /> Disable
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Enable
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                {(wf.steps || []).map((st) => (
                  <div
                    key={st.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#1D4ED8] mr-2">
                        Step {st.step_order}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {st.step_name}
                      </span>
                    </div>
                    <Badge variant="info">{st.approver_role_key.replace('_', ' ')}</Badge>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              Create Approval Workflow
            </h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Workflow Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Central Auditorium Two-Step Approval"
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

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-500">Ordered Steps</span>
                  <Button type="button" variant="outline" size="sm" onClick={addStep}>
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add Step
                  </Button>
                </div>

                {steps.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <div className="sm:col-span-1 text-xs font-bold text-center">#{s.stepOrder}</div>
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        required
                        value={s.stepName}
                        onChange={(e) =>
                          setSteps((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, stepName: e.target.value } : item
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        value={s.approverRoleKey}
                        onChange={(e) =>
                          setSteps((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    approverRoleKey: e.target
                                      .value as WorkflowStep['approverRoleKey'],
                                  }
                                : item
                            )
                          )
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      >
                        <option value="department_admin">Department Admin</option>
                        <option value="facility_admin">Facility Admin</option>
                        <option value="approver">Approver</option>
                        <option value="super_admin">Super Admin</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        value={s.approverScopeUnitId || ''}
                        onChange={(e) =>
                          setSteps((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, approverScopeUnitId: e.target.value || null }
                                : item
                            )
                          )
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      >
                        <option value="">Owner Unit Scope</option>
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-1 text-right">
                      {steps.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
                          className="text-red-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={saving}>
                  Create Workflow
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
