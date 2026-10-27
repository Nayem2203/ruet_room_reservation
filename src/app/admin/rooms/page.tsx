'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ROOM_TYPE_LABELS } from '@/lib/booking/utils'

interface AdminRoom {
  id: string
  room_code: string
  name: string
  capacity: number
  booking_enabled: boolean
  is_active: boolean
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

export default function AdminRoomsPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [rooms, setRooms] = useState<AdminRoom[]>([])
  const [units, setUnits] = useState<Option[]>([])
  const [workflows, setWorkflows] = useState<(Option & { owner_unit_id: string })[]>([])
  const [form, setForm] = useState(EMPTY)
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
      supabase.from('rooms').select('id, room_code, name, capacity, booking_enabled, is_active, facility_units(name)').order('room_code'),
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

  if (allowed === null) {
    return <div className="max-w-3xl mx-auto px-4 py-16"><div className="h-40 rounded-2xl bg-slate-200/60 animate-pulse" /></div>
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
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Manage rooms</h1>

        {message && (
          <p role={message.type === 'error' ? 'alert' : 'status'} className={`mt-4 text-sm font-medium ${message.type === 'error' ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
            {message.text}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mt-6">
          <section className="lg:col-span-3 glass-card rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-[11px] uppercase tracking-wider text-slate-500">
                <tr><th className="px-4 py-3">Room</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Seats</th><th className="px-4 py-3">Booking</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rooms.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No rooms yet</td></tr>}
                {rooms.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{r.name}</div>
                      <div className="font-mono text-xs text-slate-500">{r.room_code}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{r.facility_units?.name}</td>
                    <td className="px-4 py-3">{r.capacity}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => toggle(r)} aria-label={`Toggle booking for ${r.name}`}>
                        {r.booking_enabled ? <Badge variant="success" icon={false}>On</Badge> : <Badge variant="neutral" icon={false}>Off</Badge>}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <form onSubmit={create} className="lg:col-span-2 glass-card rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 space-y-3 h-fit">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Add a room</h2>
            <Input label="Code" required value={form.room_code} onChange={set('room_code')} />
            <Input label="Name" required value={form.name} onChange={set('name')} />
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
                <option value="">Select…</option>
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
            <Button type="submit" variant="primary" size="md" disabled={saving} className="w-full">{saving ? 'Saving…' : 'Add room'}</Button>
          </form>
        </div>
      </div>
    </div>
  )
}
