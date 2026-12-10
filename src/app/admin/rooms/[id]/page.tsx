'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { campusToIso, formatCampusDateTime, ROOM_TYPE_LABELS } from '@/shared/booking/utils'
import {
  ArrowLeft,
  Save,
  Wrench,
  CalendarClock,
  Ban,
  Trash2,
  Plus,
} from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'
import { Input } from '@/frontend/components/ui/input'

interface RoomDetail {
  id: string
  room_code: string
  name: string
  description: string | null
  room_type: string
  building: string
  floor: string
  map_location: string | null
  capacity: number
  owner_unit_id: string
  approval_workflow_id: string | null
  is_active: boolean
  visibility: string
  booking_enabled: boolean
  min_duration_minutes: number
  max_duration_minutes: number
  buffer_before_minutes: number
  buffer_after_minutes: number
  advance_booking_days: number
  cancellation_policy: string | null
  facility_units?: { id: string; name: string }
}

interface RoomFacilityRow {
  id: string
  facility_id: string
  facility_name: string
  category: string
  unit_label: string
  quantity: number
  condition_status: string
  notes: string | null
  last_verified_at: string | null
}

interface AvailabilityRuleRow {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
  is_available: boolean
}

interface BlockRow {
  id: string
  block_type: string
  start_at: string
  end_at: string
  reason: string
}

interface CatalogOption {
  id: string
  name: string
  category: string
  unit_label: string
}

interface Option {
  id: string
  name: string
  owner_unit_id?: string
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function AdminRoomDetailPage() {
  const params = useParams()
  const roomId = params.id as string

  const cachedRoom = getCachedApiData<{
    room: RoomDetail
    facilities: RoomFacilityRow[]
    availabilityRules: AvailabilityRuleRow[]
    blocks: BlockRow[]
    facilityCatalog: CatalogOption[]
    workflows: Option[]
    units: Option[]
    isSuperAdmin: boolean
  }>(`/api/admin/rooms/${roomId}`)

  const [loading, setLoading] = useState(() => !cachedRoom)
  const [room, setRoom] = useState<RoomDetail | null>(() => cachedRoom?.room ?? null)
  const [facilities, setFacilities] = useState<RoomFacilityRow[]>(
    () => cachedRoom?.facilities || []
  )
  const [rules, setRules] = useState<AvailabilityRuleRow[]>(
    () => cachedRoom?.availabilityRules || []
  )
  const [blocks, setBlocks] = useState<BlockRow[]>(() => cachedRoom?.blocks || [])
  const [catalog, setCatalog] = useState<CatalogOption[]>(
    () => cachedRoom?.facilityCatalog || []
  )
  const [workflows, setWorkflows] = useState<Option[]>(() => cachedRoom?.workflows || [])
  const [units, setUnits] = useState<Option[]>(() => cachedRoom?.units || [])
  const [isSuperAdmin, setIsSuperAdmin] = useState(() => Boolean(cachedRoom?.isSuperAdmin))

  const [tab, setTab] = useState<'metadata' | 'facilities' | 'schedule' | 'blocks'>('metadata')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Metadata form
  const [meta, setMeta] = useState<Partial<RoomDetail>>(() => cachedRoom?.room ?? {})

  // Facility add form
  const [facId, setFacId] = useState(() => cachedRoom?.facilityCatalog?.[0]?.id || '')
  const [facQty, setFacQty] = useState('1')
  const [facCondition, setFacCondition] = useState('operational')
  const [facNotes, setFacNotes] = useState('')

  // Schedule rule add form
  const [ruleDay, setRuleDay] = useState('0')
  const [ruleStart, setRuleStart] = useState('08:00')
  const [ruleEnd, setRuleEnd] = useState('17:00')

  // Block add form
  const [blockType, setBlockType] = useState('maintenance')
  const [blockDate, setBlockDate] = useState('')
  const [blockStart, setBlockStart] = useState('08:00')
  const [blockEnd, setBlockEnd] = useState('17:00')
  const [blockReason, setBlockReason] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{
        room: RoomDetail
        facilities: RoomFacilityRow[]
        availabilityRules: AvailabilityRuleRow[]
        blocks: BlockRow[]
        facilityCatalog: CatalogOption[]
        workflows: Option[]
        units: Option[]
        isSuperAdmin: boolean
      }>(`/api/admin/rooms/${roomId}`)
      setRoom(res.room)
      setMeta(res.room)
      setFacilities(res.facilities || [])
      setRules(res.availabilityRules || [])
      setBlocks(res.blocks || [])
      setCatalog(res.facilityCatalog || [])
      setWorkflows(res.workflows || [])
      setUnits(res.units || [])
      setIsSuperAdmin(Boolean(res.isSuperAdmin))
      if (res.facilityCatalog?.length > 0) {
        setFacId((prev) => prev || res.facilityCatalog[0].id)
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load room details.',
      })
    } finally {
      setLoading(false)
    }
  }, [roomId])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(t)
  }, [load])

  const saveMetadata = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFeedback(null)
    try {
      await apiFetch(`/api/admin/rooms/${roomId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: meta.name,
          description: meta.description ?? null,
          roomType: meta.room_type,
          building: meta.building,
          floor: meta.floor,
          mapLocation: meta.map_location ?? null,
          capacity: Number(meta.capacity),
          ownerUnitId: isSuperAdmin ? meta.owner_unit_id : undefined,
          approvalWorkflowId: meta.approval_workflow_id || null,
          isActive: meta.is_active,
          visibility: meta.visibility,
          bookingEnabled: meta.booking_enabled,
          minDurationMinutes: Number(meta.min_duration_minutes),
          maxDurationMinutes: Number(meta.max_duration_minutes),
          bufferBeforeMinutes: Number(meta.buffer_before_minutes),
          bufferAfterMinutes: Number(meta.buffer_after_minutes),
          advanceBookingDays: Number(meta.advance_booking_days),
          cancellationPolicy: meta.cancellation_policy ?? null,
        }),
      })
      setFeedback({ type: 'ok', text: 'Room metadata and booking policies saved.' })
      await load()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save room metadata.',
      })
    } finally {
      setSaving(false)
    }
  }

  const upsertFacility = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFeedback(null)
    try {
      await apiFetch(`/api/admin/rooms/${roomId}/facilities`, {
        method: 'POST',
        body: JSON.stringify({
          facilityId: facId,
          quantity: Number(facQty),
          conditionStatus: facCondition,
          notes: facNotes.trim() || null,
        }),
      })
      setFacNotes('')
      setFeedback({ type: 'ok', text: 'Facility inventory updated.' })
      await load()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update facility.',
      })
    } finally {
      setSaving(false)
    }
  }

  const removeFacility = async (facilityId: string) => {
    try {
      await apiFetch(
        `/api/admin/rooms/${roomId}/facilities?facilityId=${encodeURIComponent(facilityId)}`,
        { method: 'DELETE' }
      )
      await load()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to remove facility.',
      })
    }
  }

  const addRule = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFeedback(null)
    try {
      await apiFetch(`/api/admin/rooms/${roomId}/availability-rules`, {
        method: 'POST',
        body: JSON.stringify({
          dayOfWeek: Number(ruleDay),
          startTime: ruleStart,
          endTime: ruleEnd,
          isAvailable: true,
        }),
      })
      setFeedback({ type: 'ok', text: 'Weekly availability rule added.' })
      await load()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to add rule.',
      })
    } finally {
      setSaving(false)
    }
  }

  const deleteRule = async (ruleId: string) => {
    try {
      await apiFetch(
        `/api/admin/rooms/${roomId}/availability-rules?ruleId=${encodeURIComponent(ruleId)}`,
        { method: 'DELETE' }
      )
      await load()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete rule.',
      })
    }
  }

  const addBlock = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFeedback(null)
    try {
      await apiFetch(`/api/admin/rooms/${roomId}/blocks`, {
        method: 'POST',
        body: JSON.stringify({
          blockType,
          startAt: campusToIso(blockDate, blockStart),
          endAt: campusToIso(blockDate, blockEnd),
          reason: blockReason.trim(),
        }),
      })
      setBlockReason('')
      setFeedback({ type: 'ok', text: 'Room block created.' })
      await load()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to create block.',
      })
    } finally {
      setSaving(false)
    }
  }

  const deleteBlock = async (blockId: string) => {
    try {
      await apiFetch(
        `/api/admin/rooms/${roomId}/blocks?blockId=${encodeURIComponent(blockId)}`,
        { method: 'DELETE' }
      )
      await load()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to remove block.',
      })
    }
  }

  if (loading) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading room configuration...</div>
  }

  if (!room) {
    return (
      <div className="p-12 text-center">
        <p className="text-sm text-red-600 mb-4">{feedback?.text || 'Room not found.'}</p>
        <Link href="/admin/rooms">
          <Button variant="outline" size="sm">
            Back to Rooms
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/rooms"
        className="inline-flex items-center text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
      >
        <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Rooms Directory
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <span className="font-mono-code text-xs text-slate-500">{room.room_code}</span>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{room.name}</h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Owner: {room.facility_units?.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={room.booking_enabled ? 'success' : 'neutral'}>
            {room.booking_enabled ? 'Booking Open' : 'Booking Disabled'}
          </Badge>
          <Link href={`/rooms/${room.room_code}`}>
            <Button variant="outline" size="sm" className="text-xs">
              Public View
            </Button>
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-700 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 text-red-700 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'metadata', label: 'Metadata & Rules', icon: Save },
          { id: 'facilities', label: `Facilities (${facilities.length})`, icon: Wrench },
          { id: 'schedule', label: `Weekly Schedule (${rules.length})`, icon: CalendarClock },
          { id: 'blocks', label: `Blocks (${blocks.length})`, icon: Ban },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center transition-colors ${
                tab === t.id
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5 mr-1.5" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* Tab 1: Metadata */}
      {tab === 'metadata' && (
        <form
          onSubmit={saveMetadata}
          className="surface-card p-5 sm:p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Room Name"
              required
              value={meta.name || ''}
              onChange={(e) => setMeta({ ...meta, name: e.target.value })}
            />
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                Room Type
              </label>
              <select
                value={meta.room_type || 'classroom'}
                onChange={(e) => setMeta({ ...meta, room_type: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {Object.entries(ROOM_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Building"
              required
              value={meta.building || ''}
              onChange={(e) => setMeta({ ...meta, building: e.target.value })}
            />
            <Input
              label="Floor"
              required
              value={meta.floor || ''}
              onChange={(e) => setMeta({ ...meta, floor: e.target.value })}
            />
            <Input
              label="Capacity"
              type="number"
              min={1}
              required
              value={String(meta.capacity ?? 1)}
              onChange={(e) => setMeta({ ...meta, capacity: Number(e.target.value) })}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
              Description
            </label>
            <textarea
              rows={2}
              value={meta.description || ''}
              onChange={(e) => setMeta({ ...meta, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                Approval Workflow
              </label>
              <select
                value={meta.approval_workflow_id || ''}
                onChange={(e) => setMeta({ ...meta, approval_workflow_id: e.target.value || null })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">Default Unit Approvers</option>
                {workflows.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                Visibility
              </label>
              <select
                value={meta.visibility || 'public'}
                onChange={(e) => setMeta({ ...meta, visibility: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="public">Public</option>
                <option value="authenticated">Authenticated RUET Users</option>
                <option value="private">Private / Restricted</option>
              </select>
            </div>
            {isSuperAdmin && (
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                  Owner Unit
                </label>
                <select
                  value={meta.owner_unit_id || ''}
                  onChange={(e) => setMeta({ ...meta, owner_unit_id: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <Input
              label="Min Min"
              type="number"
              min={5}
              value={String(meta.min_duration_minutes ?? 30)}
              onChange={(e) =>
                setMeta({ ...meta, min_duration_minutes: Number(e.target.value) })
              }
            />
            <Input
              label="Max Min"
              type="number"
              min={5}
              value={String(meta.max_duration_minutes ?? 480)}
              onChange={(e) =>
                setMeta({ ...meta, max_duration_minutes: Number(e.target.value) })
              }
            />
            <Input
              label="Buffer Before"
              type="number"
              min={0}
              value={String(meta.buffer_before_minutes ?? 0)}
              onChange={(e) =>
                setMeta({ ...meta, buffer_before_minutes: Number(e.target.value) })
              }
            />
            <Input
              label="Buffer After"
              type="number"
              min={0}
              value={String(meta.buffer_after_minutes ?? 0)}
              onChange={(e) =>
                setMeta({ ...meta, buffer_after_minutes: Number(e.target.value) })
              }
            />
            <Input
              label="Days Ahead"
              type="number"
              min={1}
              value={String(meta.advance_booking_days ?? 30)}
              onChange={(e) =>
                setMeta({ ...meta, advance_booking_days: Number(e.target.value) })
              }
            />
          </div>

          <div className="flex flex-wrap gap-6 pt-2 text-xs">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(meta.booking_enabled)}
                onChange={(e) => setMeta({ ...meta, booking_enabled: e.target.checked })}
              />
              <span className="font-semibold">Booking Enabled</span>
            </label>
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(meta.is_active)}
                onChange={(e) => setMeta({ ...meta, is_active: e.target.checked })}
              />
              <span className="font-semibold">Room Active in Catalog</span>
            </label>
          </div>

          <Button type="submit" variant="primary" size="md" isLoading={saving}>
            <Save className="w-4 h-4 mr-1.5" /> Save Changes
          </Button>
        </form>
      )}

      {/* Tab 2: Facilities */}
      {tab === 'facilities' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 surface-card overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Facility</th>
                  <th className="px-4 py-3">Quantity</th>
                  <th className="px-4 py-3">Condition</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {facilities.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No facilities assigned to this room yet.
                    </td>
                  </tr>
                ) : (
                  facilities.map((f) => (
                    <tr key={f.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {f.facility_name}
                      </td>
                      <td className="px-4 py-3">
                        {f.quantity} {f.unit_label}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            f.condition_status === 'operational'
                              ? 'success'
                              : f.condition_status === 'degraded'
                              ? 'warning'
                              : 'danger'
                          }
                        >
                          {f.condition_status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{f.notes || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => removeFacility(f.facility_id)}
                          className="text-red-600 hover:text-red-700 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={upsertFacility}
            className="surface-card p-5 space-y-4 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Add / Update Room Facility
            </h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Catalog Item</label>
              <select
                value={facId}
                onChange={(e) => setFacId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.category})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Quantity"
                type="number"
                min={0}
                value={facQty}
                onChange={(e) => setFacQty(e.target.value)}
              />
              <div>
                <label className="block text-xs font-semibold mb-1">Condition</label>
                <select
                  value={facCondition}
                  onChange={(e) => setFacCondition(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="operational">Operational</option>
                  <option value="degraded">Degraded</option>
                  <option value="non_functional">Non-Functional</option>
                </select>
              </div>
            </div>
            <Input
              label="Notes"
              placeholder="e.g. HDMI cable in podium"
              value={facNotes}
              onChange={(e) => setFacNotes(e.target.value)}
            />
            <Button type="submit" variant="primary" size="sm" isLoading={saving} className="w-full">
              <Plus className="w-3.5 h-3.5 mr-1" /> Save Facility
            </Button>
          </form>
        </div>
      )}

      {/* Tab 3: Weekly Schedule */}
      {tab === 'schedule' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 surface-card overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Day</th>
                  <th className="px-4 py-3">Window (Asia/Dhaka)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rules.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No weekly rules configured.
                    </td>
                  </tr>
                ) : (
                  rules.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-semibold">{DAY_NAMES[r.day_of_week]}</td>
                      <td className="px-4 py-3 font-mono">
                        {r.start_time.slice(0, 5)} – {r.end_time.slice(0, 5)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={r.is_available ? 'success' : 'neutral'}>
                          {r.is_available ? 'Open' : 'Closed'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => deleteRule(r.id)}
                          className="text-red-600 hover:text-red-700 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={addRule}
            className="surface-card p-5 space-y-4 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Add Weekly Rule
            </h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Day of Week</label>
              <select
                value={ruleDay}
                onChange={(e) => setRuleDay(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                {DAY_NAMES.map((d, idx) => (
                  <option key={d} value={idx}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Start Time"
                type="time"
                value={ruleStart}
                onChange={(e) => setRuleStart(e.target.value)}
              />
              <Input
                label="End Time"
                type="time"
                value={ruleEnd}
                onChange={(e) => setRuleEnd(e.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" size="sm" isLoading={saving} className="w-full">
              Add Rule
            </Button>
          </form>
        </div>
      )}

      {/* Tab 4: Blocks */}
      {tab === 'blocks' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 surface-card overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Window</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {blocks.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No maintenance or exam blocks scheduled.
                    </td>
                  </tr>
                ) : (
                  blocks.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3">
                        <Badge variant="warning">{b.block_type.replace('_', ' ')}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {formatCampusDateTime(b.start_at)} → {formatCampusDateTime(b.end_at)}
                      </td>
                      <td className="px-4 py-3">{b.reason}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => deleteBlock(b.id)}
                          className="text-red-600 hover:text-red-700 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={addBlock}
            className="surface-card p-5 space-y-4 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Schedule Block
            </h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Block Type</label>
              <select
                value={blockType}
                onChange={(e) => setBlockType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="maintenance">Maintenance</option>
                <option value="exam">Exam Lockout</option>
                <option value="university_event">University Event</option>
                <option value="manual_block">Manual Hold</option>
              </select>
            </div>
            <Input
              label="Date"
              type="date"
              required
              value={blockDate}
              onChange={(e) => setBlockDate(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Start Time"
                type="time"
                required
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
              />
              <Input
                label="End Time"
                type="time"
                required
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
              />
            </div>
            <Input
              label="Reason"
              required
              placeholder="Reason for blackout..."
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
            />
            <Button type="submit" variant="primary" size="sm" isLoading={saving} className="w-full">
              Add Block
            </Button>
          </form>
        </div>
      )}
    </div>
  )
}
