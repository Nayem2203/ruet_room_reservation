'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Download, Upload, Ban, PlusCircle, Check } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ROOM_TYPE_LABELS, campusToIso } from '@/lib/booking/utils'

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
  facility_units: { name: string } | null
}

interface Option { id: string; name: string }

const selectClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-300/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]'

const EMPTY = {
  room_code: '', name: '', description: '', room_type: 'classroom', building: '', floor: '',
  capacity: '', owner_unit_id: '', approval_workflow_id: '', min_duration_minutes: '30',
  max_duration_minutes: '480', advance_booking_days: '30',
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
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [rooms, setRooms] = useState<AdminRoom[]>([])
  const [units, setUnits] = useState<Option[]>([])
  const [workflows, setWorkflows] = useState<(Option & { owner_unit_id: string })[]>([])
  const [activeTab, setActiveTab] = useState<'rooms' | 'block' | 'import'>('rooms')

  const [form, setForm] = useState(EMPTY)
  const [blockForm, setBlockForm] = useState(EMPTY_BLOCK)
  const [importCsv, setImportCsv] = useState('')

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'error' | 'ok'; text: string } | null>(null)

  const load = useCallback(async () => {
    const supabase = createClient()
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) {
      setAllowed(false)
      return
    }
    const { data: roles } = await supabase
      .from('role_assignments')
      .select('role_key')
      .eq('user_id', auth.user.id)
      .is('revoked_at', null)
    const ok = (roles ?? []).some((r) => ['super_admin', 'department_admin', 'facility_admin'].includes((r as { role_key: string }).role_key))
    setAllowed(ok)
    if (!ok) return

    const [roomRes, unitRes, wfRes] = await Promise.all([
      supabase.from('rooms').select('id, room_code, name, capacity, booking_enabled, is_active, building, floor, room_type, facility_units(name)').order('room_code'),
      supabase.from('facility_units').select('id, name').eq('is_active', true).order('name'),
      supabase.from('approval_workflows').select('id, name, owner_unit_id').eq('is_active', true).order('name'),
    ])
    setRooms((roomRes.data ?? []) as unknown as AdminRoom[])
    setUnits((unitRes.data ?? []) as Option[])
    setWorkflows((wfRes.data ?? []) as unknown as (Option & { owner_unit_id: string })[])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    const supabase = createClient()
    const { error } = await supabase.from('rooms').insert({
      room_code: form.room_code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      room_type: form.room_type,
      building: form.building.trim(),
      floor: form.floor.trim(),
      capacity: Number(form.capacity),
      owner_unit_id: form.owner_unit_id,
      approval_workflow_id: form.approval_workflow_id || null,
      min_duration_minutes: Number(form.min_duration_minutes),
      max_duration_minutes: Number(form.max_duration_minutes),
      advance_booking_days: Number(form.advance_booking_days),
      booking_enabled: false,
    } as never)
    setSaving(false)
    if (error) {
      setMessage({ type: 'error', text: error.message })
      return
    }
    setMessage({ type: 'ok', text: 'Room added. Booking stays off until you enable it.' })
    setForm(EMPTY)
    load()
  }

  const toggle = async (room: AdminRoom) => {
    const supabase = createClient()
    const { error } = await supabase.from('rooms').update({ booking_enabled: !room.booking_enabled } as never).eq('id', room.id)
    if (error) setMessage({ type: 'error', text: error.message })
    else load()
  }

  const exportCSV = () => {
    const headers = ['room_code', 'name', 'room_type', 'building', 'floor', 'capacity', 'owner_unit', 'booking_enabled']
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
    const startIso = campusToIso(blockForm.date, blockForm.start_time)
    const endIso = campusToIso(blockForm.date, blockForm.end_time)

    const supabase = createClient()
    const { error } = await supabase.from('room_blocks').insert({
      room_id: blockForm.room_id,
      block_type: blockForm.block_type,
      start_at: startIso,
      end_at: endIso,
      reason: blockForm.reason.trim(),
    } as never)

    setSaving(false)
    if (error) {
      setMessage({ type: 'error', text: error.message })
      return
    }
    setMessage({ type: 'ok', text: 'Room block scheduled successfully.' })
    setBlockForm(EMPTY_BLOCK)
    setActiveTab('rooms')
  }

  const processImport = async () => {
    if (!importCsv.trim()) return
    setSaving(true)
    setMessage(null)

    const lines = importCsv.trim().split('\n')
    if (lines.length < 2) {
      setMessage({ type: 'error', text: 'CSV must contain a header row and at least one data row.' })
      setSaving(false)
      return
    }

    const defaultUnit = units[0]?.id
    if (!defaultUnit) {
      setMessage({ type: 'error', text: 'No facility units available for room assignment.' })
      setSaving(false)
      return
    }

    const supabase = createClient()
    let imported = 0
    let failed = 0

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',').map((p) => p.replace(/^"|"$/g, '').trim())
      if (parts.length >= 6) {
        const [code, name, type, building, floor, capacity] = parts
        const { error } = await supabase.from('rooms').insert({
          room_code: code.toUpperCase(),
          name,
          room_type: type || 'classroom',
          building: building || 'Campus',
          floor: floor || '1st',
          capacity: Number(capacity) || 30,
          owner_unit_id: defaultUnit,
          booking_enabled: false, // Per rule: imported rooms require admin review before becoming bookable
        } as never)
        if (error) failed++
        else imported++
      }
    }

    setSaving(false)
    setMessage({
      type: 'ok',
      text: `Import complete: ${imported} room(s) added with booking disabled for review (${failed} failed or duplicate).`,
    })
    setImportCsv('')
    setActiveTab('rooms')
    load()
  }

  if (allowed === null) {
    return <div className="max-w-5xl mx-auto px-4 py-16"><div className="h-40 rounded-2xl bg-slate-200/60 animate-pulse" /></div>
  }
  if (!allowed) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Admins only</h1>
        <Link href="/" className="inline-block mt-4"><Button variant="outline" size="sm">Home</Button></Link>
      </div>
    )
  }

  const unitWorkflows = workflows.filter((w) => !form.owner_unit_id || w.owner_unit_id === form.owner_unit_id)

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Manage Rooms & Inventory</h1>
            <p className="text-xs text-slate-500 mt-0.5">Configure facility catalog, room availability, maintenance locks, and booking status</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCSV} className="text-xs">
              <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
            </Button>
            <Button
              variant={activeTab === 'import' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setActiveTab(activeTab === 'import' ? 'rooms' : 'import')}
              className="text-xs"
            >
              <Upload className="w-3.5 h-3.5 mr-1.5" /> Import
            </Button>
            <Button
              variant={activeTab === 'block' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setActiveTab(activeTab === 'block' ? 'rooms' : 'block')}
              className="text-xs"
            >
              <Ban className="w-3.5 h-3.5 mr-1.5" /> Room Block
            </Button>
          </div>
        </div>

        {message && (
          <p role={message.type === 'error' ? 'alert' : 'status'} className={`mt-4 text-sm font-medium ${message.type === 'error' ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
            {message.text}
          </p>
        )}

        {/* Tab: Room Block Form */}
        {activeTab === 'block' && (
          <form onSubmit={createBlock} className="glass-card rounded-2xl p-6 border-2 border-amber-300 dark:border-amber-700 mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center">
                <Ban className="w-4 h-4 mr-2 text-amber-600" /> Schedule Maintenance or Exam Lockout
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setActiveTab('rooms')}>Close</Button>
            </div>
            <p className="text-xs text-slate-500">
              Blocks will prevent room bookings from being requested or approved during this window.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Select Room <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={blockForm.room_id}
                  onChange={(e) => setBlockForm({ ...blockForm, room_id: e.target.value })}
                  className={selectClass}
                >
                  <option value="">Select a facility…</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} ({r.room_code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Block Type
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
              placeholder="e.g. Annual AC servicing or EEE Term Final Exam"
              value={blockForm.reason}
              onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
            />

            <Button type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? 'Saving…' : 'Apply Lockout'}
            </Button>
          </form>
        )}

        {/* Tab: CSV Import */}
        {activeTab === 'import' && (
          <div className="glass-card rounded-2xl p-6 border-2 border-blue-300 dark:border-blue-700 mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center">
                <Upload className="w-4 h-4 mr-2 text-[#1D4ED8]" /> Import Room Inventory (CSV)
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setActiveTab('rooms')}>Close</Button>
            </div>
            <p className="text-xs text-slate-500">
              Format: <span className="font-mono">room_code, name, room_type, building, floor, capacity</span>
              <br />All imported spaces will be set to booking disabled until an administrator reviews and verifies their inventory.
            </p>

            <textarea
              rows={5}
              placeholder={`room_code, name, room_type, building, floor, capacity\nCSE-LAB-401, CSE Software Lab 4, laboratory, CSE Building, 4th, 45\nCE-SM-202, Civil Smart Room, seminar_room, CE Building, 2nd, 60`}
              value={importCsv}
              onChange={(e) => setImportCsv(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs focus:outline-none"
            />

            <Button variant="primary" size="md" disabled={saving || !importCsv.trim()} onClick={processImport}>
              {saving ? 'Importing…' : 'Process Import'}
            </Button>
          </div>
        )}

        {/* Main Room Directory & Creation Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mt-6">
          <section className="lg:col-span-3 glass-card rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Active Catalog ({rooms.length})</h2>
              <span className="text-[11px] text-slate-500">Click on/off to toggle booking status</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Room</th>
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3">Seats</th>
                    <th className="px-4 py-3">Booking Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rooms.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No rooms yet</td></tr>}
                  {rooms.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{r.name}</div>
                        <div className="font-mono text-xs text-slate-500">{r.room_code} · {r.building}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 text-xs">{r.facility_units?.name || 'Unassigned'}</td>
                      <td className="px-4 py-3 text-xs font-semibold">{r.capacity}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => toggle(r)} aria-label={`Toggle booking for ${r.name}`} className="cursor-pointer">
                          {r.booking_enabled ? (
                            <Badge variant="success" icon={false}>Open (On)</Badge>
                          ) : (
                            <Badge variant="neutral" icon={false}>Disabled (Off)</Badge>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add a room form */}
          <form onSubmit={create} className="lg:col-span-2 glass-card rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 space-y-3 h-fit">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center">
              <PlusCircle className="w-4 h-4 mr-1.5 text-[#1D4ED8]" /> Add New Facility
            </h2>
            <Input label="Room Code" required placeholder="e.g. AUD-01, CSE-301" value={form.room_code} onChange={set('room_code')} />
            <Input label="Facility Name" required placeholder="e.g. EEE Conference Hall" value={form.name} onChange={set('name')} />
            <div>
              <label htmlFor="room_type" className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1.5">Type</label>
              <select id="room_type" value={form.room_type} onChange={set('room_type')} className={selectClass}>
                {Object.entries(ROOM_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Building" required value={form.building} onChange={set('building')} />
              <Input label="Floor" required value={form.floor} onChange={set('floor')} />
            </div>
            <Input label="Capacity" type="number" min={1} required value={form.capacity} onChange={set('capacity')} />
            <div>
              <label htmlFor="owner_unit" className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1.5">Owner unit <span className="text-red-500">*</span></label>
              <select id="owner_unit" required value={form.owner_unit_id} onChange={set('owner_unit_id')} className={selectClass}>
                <option value="">Select unit…</option>
                {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="workflow" className="block text-xs font-bold tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1.5">Approval workflow</label>
              <select id="workflow" value={form.approval_workflow_id} onChange={set('approval_workflow_id')} className={selectClass}>
                <option value="">Owner unit admin (default)</option>
                {unitWorkflows.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Input label="Min min" type="number" min={5} value={form.min_duration_minutes} onChange={set('min_duration_minutes')} />
              <Input label="Max min" type="number" min={5} value={form.max_duration_minutes} onChange={set('max_duration_minutes')} />
              <Input label="Days ahead" type="number" min={1} value={form.advance_booking_days} onChange={set('advance_booking_days')} />
            </div>
            <Button type="submit" variant="primary" size="md" disabled={saving} className="w-full">
              {saving ? 'Saving…' : 'Add Room'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
