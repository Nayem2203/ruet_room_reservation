'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Download,
  Upload,
  Ban,
  PlusCircle,
  Users,
  AlertTriangle,
  Wrench,
  SlidersHorizontal,
} from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'
import { Input } from '@/frontend/components/ui/input'
import { ROOM_TYPE_LABELS, campusToIso } from '@/shared/booking/utils'

interface AdminRoom {
  id: string
  room_code: string
  name: string
  capacity: number
  booking_enabled: boolean
  is_active: boolean
  building: string
  floor: string
  room_type: string
  owner_unit_id: string
  approval_workflow_id: string | null
  has_template?: boolean
  workflow?: { id: string; name: string } | null
  facility_units: { id: string; name: string; unit_type: string } | null
}

interface Option {
  id: string
  name: string
}

interface CatalogItem {
  id: string
  name: string
  category: string
  unit_label: string
  is_active: boolean
}

const selectClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-300/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]'

const EMPTY = {
  room_code: '',
  name: '',
  description: '',
  room_type: 'classroom',
  building: '',
  floor: '',
  capacity: '',
  owner_unit_id: '',
  approval_workflow_id: '',
  visibility: 'public',
  min_duration_minutes: '30',
  max_duration_minutes: '480',
  advance_booking_days: '30',
}

const EMPTY_BLOCK = {
  room_id: '',
  block_type: 'maintenance',
  date: '',
  start_time: '08:00',
  end_time: '18:00',
  reason: '',
}

export default function AdminRoomsPage() {
  const cachedRooms = getCachedApiData<{
    rooms: AdminRoom[]
    units: Option[]
    workflows: (Option & { owner_unit_id: string })[]
    isSuperAdmin: boolean
  }>('/api/admin/rooms')
  const cachedCat = getCachedApiData<{ catalog: CatalogItem[] }>('/api/admin/facility-catalog')

  const [loading, setLoading] = useState(() => !cachedRooms)
  const [allowed, setAllowed] = useState<boolean>(true)
  const [isSuperAdmin, setIsSuperAdmin] = useState(() => Boolean(cachedRooms?.isSuperAdmin))
  const [rooms, setRooms] = useState<AdminRoom[]>(() => cachedRooms?.rooms || [])
  const [units, setUnits] = useState<Option[]>(() => cachedRooms?.units || [])
  const [workflows, setWorkflows] = useState<(Option & { owner_unit_id: string })[]>(
    () => cachedRooms?.workflows || []
  )
  const [catalog, setCatalog] = useState<CatalogItem[]>(() => cachedCat?.catalog || [])

  const [sectionTab, setSectionTab] = useState<'rooms' | 'catalog'>('rooms')
  const [activeAction, setActiveAction] = useState<'none' | 'block' | 'import'>('none')

  const [form, setForm] = useState(EMPTY)
  const [blockForm, setBlockForm] = useState(EMPTY_BLOCK)
  const [importCsv, setImportCsv] = useState('')
  const [importUnitId, setImportUnitId] = useState('')

  // Catalog form
  const [catName, setCatName] = useState('')
  const [catCategory, setCatCategory] = useState('audio_visual')
  const [catUnitLabel, setCatUnitLabel] = useState('units')

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'error' | 'ok'; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const [roomRes, catRes] = await Promise.all([
        apiFetch<{
          rooms: AdminRoom[]
          units: Option[]
          workflows: (Option & { owner_unit_id: string })[]
          isSuperAdmin: boolean
        }>('/api/admin/rooms'),
        apiFetch<{ catalog: CatalogItem[] }>('/api/admin/facility-catalog').catch(() => ({
          catalog: [] as CatalogItem[],
        })),
      ])

      setAllowed(true)
      setRooms(roomRes.rooms || [])
      setUnits(roomRes.units || [])
      setWorkflows(roomRes.workflows || [])
      setIsSuperAdmin(Boolean(roomRes.isSuperAdmin))
      setCatalog(catRes.catalog || [])

      if (roomRes.units?.length > 0) {
        setImportUnitId((prev) => prev || roomRes.units[0].id)
        setForm((prev) => (prev.owner_unit_id ? prev : { ...prev, owner_unit_id: roomRes.units[0].id }))
      }
    } catch (err) {
      setAllowed(false)
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load rooms.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(t)
  }, [load])

  const set =
    (k: keyof typeof EMPTY) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }))

  const createRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await apiFetch('/api/admin/rooms', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: form.room_code.trim().toUpperCase(),
          name: form.name.trim(),
          description: form.description.trim() || null,
          roomType: form.room_type,
          building: form.building.trim(),
          floor: form.floor.trim(),
          capacity: Number(form.capacity),
          ownerUnitId: form.owner_unit_id,
          approvalWorkflowId: form.approval_workflow_id || null,
          visibility: form.visibility,
          minDurationMinutes: Number(form.min_duration_minutes),
          maxDurationMinutes: Number(form.max_duration_minutes),
          advanceBookingDays: Number(form.advance_booking_days),
        }),
      })
      setMessage({ type: 'ok', text: 'Room added. Booking stays off until you enable it.' })
      setForm({ ...EMPTY, owner_unit_id: units[0]?.id || '' })
      await load()
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to create room.',
      })
    } finally {
      setSaving(false)
    }
  }

  const toggleBooking = async (room: AdminRoom) => {
    setMessage(null)
    try {
      await apiFetch(`/api/admin/rooms/${room.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ bookingEnabled: !room.booking_enabled }),
      })
      await load()
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update booking toggle.',
      })
    }
  }

  const exportCSV = () => {
    const headers = [
      'room_code',
      'name',
      'room_type',
      'building',
      'floor',
      'capacity',
      'owner_unit',
      'booking_enabled',
    ]
    const rows = rooms.map((r) => [
      r.room_code,
      `"${r.name}"`,
      r.room_type,
      `"${r.building}"`,
      `"${r.floor}"`,
      r.capacity,
      `"${r.facility_units?.name || ''}"`,
      r.booking_enabled ? 'true' : 'false',
    ])
    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `ruet_rooms_inventory_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const createBlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!blockForm.room_id || !blockForm.date || !blockForm.reason.trim()) {
      setMessage({ type: 'error', text: 'Select a room, date, and state a reason for the block.' })
      return
    }
    setSaving(true)
    setMessage(null)
    try {
      await apiFetch(`/api/admin/rooms/${blockForm.room_id}/blocks`, {
        method: 'POST',
        body: JSON.stringify({
          blockType: blockForm.block_type,
          startAt: campusToIso(blockForm.date, blockForm.start_time),
          endAt: campusToIso(blockForm.date, blockForm.end_time),
          reason: blockForm.reason.trim(),
        }),
      })
      setMessage({ type: 'ok', text: 'Room block scheduled successfully.' })
      setBlockForm(EMPTY_BLOCK)
      setActiveAction('none')
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to create room block.',
      })
    } finally {
      setSaving(false)
    }
  }

  const processImport = async () => {
    if (!importCsv.trim()) return
    setSaving(true)
    setMessage(null)
    try {
      const res = await apiFetch<{ imported: number; failed: number }>('/api/admin/rooms/import', {
        method: 'POST',
        body: JSON.stringify({
          csv: importCsv,
          ownerUnitId: importUnitId || undefined,
        }),
      })
      setMessage({
        type: 'ok',
        text: `Import complete: ${res.imported} room(s) added with booking disabled for review (${res.failed} failed or duplicate).`,
      })
      setImportCsv('')
      setActiveAction('none')
      await load()
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'CSV import failed.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleAddCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await apiFetch('/api/admin/facility-catalog', {
        method: 'POST',
        body: JSON.stringify({
          name: catName.trim(),
          category: catCategory,
          unitLabel: catUnitLabel.trim() || 'units',
        }),
      })
      setCatName('')
      setMessage({ type: 'ok', text: 'Facility catalog item added.' })
      await load()
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to add catalog item.',
      })
    } finally {
      setSaving(false)
    }
  }

  const toggleCatalogActive = async (item: CatalogItem) => {
    try {
      await apiFetch('/api/admin/facility-catalog', {
        method: 'PATCH',
        body: JSON.stringify({ id: item.id, isActive: !item.is_active }),
      })
      await load()
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update catalog item.',
      })
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="h-40 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
      </div>
    )
  }

  if (!allowed) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Admins only</h1>
        <p className="text-xs text-slate-500 mt-1">{message?.text}</p>
        <Link href="/" className="inline-block mt-4">
          <Button variant="outline" size="sm">
            Home
          </Button>
        </Link>
      </div>
    )
  }

  const unitWorkflows = workflows.filter(
    (w) => !form.owner_unit_id || w.owner_unit_id === form.owner_unit_id
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Manage rooms &amp; inventory
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Configure facility catalog, room rules, maintenance locks, and booking status
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin">
            <Button variant="outline" size="sm" className="text-xs bg-white dark:bg-slate-900">
              <Users className="w-3.5 h-3.5 mr-1.5 text-[#1D4ED8]" /> Dept Admins
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={exportCSV} className="text-xs">
            <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
          </Button>
          <Button
            variant={activeAction === 'import' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setActiveAction(activeAction === 'import' ? 'none' : 'import')}
            className="text-xs"
          >
            <Upload className="w-3.5 h-3.5 mr-1.5" /> Import CSV
          </Button>
          <Button
            variant={activeAction === 'block' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setActiveAction(activeAction === 'block' ? 'none' : 'block')}
            className="text-xs"
          >
            <Ban className="w-3.5 h-3.5 mr-1.5" /> Quick Block
          </Button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setSectionTab('rooms')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            sectionTab === 'rooms'
              ? 'bg-[#1D4ED8] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Rooms &amp; Blocks ({rooms.length})
        </button>
        <button
          onClick={() => setSectionTab('catalog')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center ${
            sectionTab === 'catalog'
              ? 'bg-[#1D4ED8] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Wrench className="w-3.5 h-3.5 mr-1.5" /> Facility Catalog ({catalog.length})
        </button>
      </div>

      {message && (
        <p
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`text-sm font-medium p-3.5 rounded-xl border ${
            message.type === 'error'
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {message.text}
        </p>
      )}

      {sectionTab === 'rooms' && (
        <>
          {/* Quick Room Block Form */}
          {activeAction === 'block' && (
            <form
              onSubmit={createBlock}
              className="surface-card p-5 sm:p-6 border-[var(--warning-border)] space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center">
                  <Ban className="w-4 h-4 mr-2 text-amber-600" /> Schedule Maintenance or Exam Lockout
                </h2>
                <Button variant="ghost" size="sm" type="button" onClick={() => setActiveAction('none')}>
                  Close
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Select room *
                  </label>
                  <select
                    required
                    value={blockForm.room_id}
                    onChange={(e) => setBlockForm({ ...blockForm, room_id: e.target.value })}
                    className={selectClass}
                  >
                    <option value="">Select a facility…</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.room_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Block type
                  </label>
                  <select
                    value={blockForm.block_type}
                    onChange={(e) => setBlockForm({ ...blockForm, block_type: e.target.value })}
                    className={selectClass}
                  >
                    <option value="maintenance">Facility Maintenance</option>
                    <option value="exam">Semester Final Exam Lockout</option>
                    <option value="university_event">Official University Ceremony</option>
                    <option value="manual_block">Administrative Hold</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Date"
                  type="date"
                  required
                  value={blockForm.date}
                  onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })}
                />
                <Input
                  label="Start Time"
                  type="time"
                  required
                  value={blockForm.start_time}
                  onChange={(e) => setBlockForm({ ...blockForm, start_time: e.target.value })}
                />
                <Input
                  label="End Time"
                  type="time"
                  required
                  value={blockForm.end_time}
                  onChange={(e) => setBlockForm({ ...blockForm, end_time: e.target.value })}
                />
              </div>
              <Input
                label="Reason / Notes"
                required
                placeholder="e.g. Annual AC servicing or Term Final Exam"
                value={blockForm.reason}
                onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
              />
              <Button type="submit" variant="primary" size="md" disabled={saving}>
                {saving ? 'Saving…' : 'Apply Lockout'}
              </Button>
            </form>
          )}

          {/* CSV Import */}
          {activeAction === 'import' && (
            <div className="surface-card p-5 sm:p-6 border-[#1E5F9A] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center">
                  <Upload className="w-4 h-4 mr-2 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Import room inventory (CSV)
                </h2>
                <Button variant="ghost" size="sm" type="button" onClick={() => setActiveAction('none')}>
                  Close
                </Button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target owner unit
                </label>
                <select
                  value={importUnitId}
                  onChange={(e) => setImportUnitId(e.target.value)}
                  className={selectClass}
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-slate-500">
                Format: <span className="font-mono">room_code, name, room_type, building, floor, capacity</span>
              </p>
              <textarea
                rows={5}
                placeholder={`room_code, name, room_type, building, floor, capacity\nCSE-LAB-401, CSE Software Lab 4, laboratory, CSE Building, 4th, 45`}
                value={importCsv}
                onChange={(e) => setImportCsv(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs focus:outline-none"
              />
              <Button
                variant="primary"
                size="md"
                disabled={saving || !importCsv.trim()}
                onClick={processImport}
              >
                {saving ? 'Importing…' : 'Process Import'}
              </Button>
            </div>
          )}

          {/* Main Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <section className="lg:col-span-3 surface-card overflow-hidden">
              <div className="p-4 border-b border-[var(--border)] flex justify-between items-center">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                  Active catalog ({rooms.length})
                </h2>
                <span className="text-xs text-slate-500">
                  Click status to toggle booking; open Manage for rules/facilities
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--surface-subtle)] text-left text-xs font-medium text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Room &amp; Governance</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3">Seats</th>
                      <th className="px-4 py-3">Booking</th>
                      <th className="px-4 py-3 text-right">Config</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rooms.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                          No rooms yet
                        </td>
                      </tr>
                    )}
                    {rooms.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{r.name}</div>
                          <div className="font-mono text-xs text-slate-500">
                            {r.room_code} · {r.building}
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {!r.approval_workflow_id && (
                              <span className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                                <AlertTriangle className="w-3 h-3 mr-1" /> No Workflow
                              </span>
                            )}
                            {r.has_template === false && (
                              <span className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300">
                                <AlertTriangle className="w-3 h-3 mr-1" /> No Template
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 text-xs">
                          {r.facility_units?.name || 'Unassigned'}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">{r.capacity}</td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => toggleBooking(r)}
                            aria-label={`Toggle booking for ${r.name}`}
                            className="cursor-pointer"
                          >
                            {r.booking_enabled ? (
                              <Badge variant="success">
                                Open
                              </Badge>
                            ) : (
                              <Badge variant="neutral">
                                Disabled
                              </Badge>
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link href={`/admin/rooms/${r.id}`}>
                            <Button variant="outline" size="sm" className="text-xs h-7 px-2.5">
                              <SlidersHorizontal className="w-3 h-3 mr-1" /> Manage
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Add a room form */}
            <form
              onSubmit={createRoom}
              className="lg:col-span-2 surface-card p-5 space-y-3 h-fit"
            >
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center">
                <PlusCircle className="w-4 h-4 mr-1.5 text-[#1D4ED8]" /> Add New Facility
              </h2>
              <Input
                label="Room Code"
                required
                placeholder="e.g. AUD-01, CSE-301"
                value={form.room_code}
                onChange={set('room_code')}
              />
              <Input
                label="Facility Name"
                required
                placeholder="e.g. EEE Conference Hall"
                value={form.name}
                onChange={set('name')}
              />
              <div>
                <label className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                  Type
                </label>
                <select value={form.room_type} onChange={set('room_type')} className={selectClass}>
                  {Object.entries(ROOM_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Building" required value={form.building} onChange={set('building')} />
                <Input label="Floor" required value={form.floor} onChange={set('floor')} />
              </div>
              <Input
                label="Capacity"
                type="number"
                min={1}
                required
                value={form.capacity}
                onChange={set('capacity')}
              />
              <div>
                <label className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                  Owner unit *
                </label>
                <select
                  required
                  value={form.owner_unit_id}
                  onChange={set('owner_unit_id')}
                  className={selectClass}
                >
                  <option value="">Select unit…</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                  Approval workflow
                </label>
                <select
                  value={form.approval_workflow_id}
                  onChange={set('approval_workflow_id')}
                  className={selectClass}
                >
                  <option value="">Owner unit admin (default)</option>
                  {unitWorkflows.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Input
                  label="Min min"
                  type="number"
                  min={5}
                  value={form.min_duration_minutes}
                  onChange={set('min_duration_minutes')}
                />
                <Input
                  label="Max min"
                  type="number"
                  min={5}
                  value={form.max_duration_minutes}
                  onChange={set('max_duration_minutes')}
                />
                <Input
                  label="Days ahead"
                  type="number"
                  min={1}
                  value={form.advance_booking_days}
                  onChange={set('advance_booking_days')}
                />
              </div>
              <Button type="submit" variant="primary" size="md" disabled={saving} className="w-full">
                {saving ? 'Saving…' : 'Add Room'}
              </Button>
            </form>
          </div>
        </>
      )}

      {sectionTab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 surface-card overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Campus Equipment &amp; Facility Catalog
              </h2>
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {catalog.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {item.name}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-300">
                      {item.category.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{item.unit_label}</td>
                    <td className="px-4 py-3 text-right">
                      {isSuperAdmin ? (
                        <button onClick={() => toggleCatalogActive(item)}>
                          <Badge variant={item.is_active ? 'success' : 'neutral'}>
                            {item.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </button>
                      ) : (
                        <Badge variant={item.is_active ? 'success' : 'neutral'}>
                          {item.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddCatalogItem}
            className="surface-card p-5 space-y-4 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Catalog Item</h3>
            <Input
              label="Facility Name"
              required
              placeholder="e.g. Wireless Microphones"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
            />
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={catCategory}
                onChange={(e) => setCatCategory(e.target.value)}
                className={selectClass}
              >
                <option value="audio_visual">Audio Visual</option>
                <option value="furniture">Furniture</option>
                <option value="utility">Utility</option>
                <option value="computing">Computing</option>
                <option value="other">Other</option>
              </select>
            </div>
            <Input
              label="Unit Label"
              required
              placeholder="units, mics, sets"
              value={catUnitLabel}
              onChange={(e) => setCatUnitLabel(e.target.value)}
            />
            <Button type="submit" variant="primary" size="md" isLoading={saving} className="w-full">
              Add to Catalog
            </Button>
          </form>
        </div>
      )}
    </div>
  )
}
