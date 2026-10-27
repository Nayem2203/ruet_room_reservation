'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Search, DoorOpen } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { RoomCard, type RoomListItem } from '@/components/rooms/RoomCard'
import { ROOM_TYPE_LABELS, campusToIso } from '@/lib/booking/utils'

const selectClass =
  'w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]'

export default function RoomsPage() {
  const [rooms, setRooms] = useState<RoomListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [roomType, setRoomType] = useState('all')
  const [ownerType, setOwnerType] = useState('all')
  const [minCapacity, setMinCapacity] = useState('')
  const [facility, setFacility] = useState('all')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [busyRoomIds, setBusyRoomIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('rooms')
        .select('*, facility_units(name, unit_type), room_facilities(quantity, facility_catalog(name))')
        .eq('is_active', true)
        .order('name', { ascending: true })

      if (error) {
        setError('Could not load rooms. Try again in a moment.')
      } else {
        setRooms((data ?? []) as unknown as RoomListItem[])
      }
      setLoading(false)
    }
    load()
  }, [])

  const windowReady = Boolean(date && startTime && endTime && endTime > startTime)

  useEffect(() => {
    if (!windowReady) return
    let cancelled = false
    const run = async () => {
      const supabase = createClient()
      const startIso = campusToIso(date, startTime)
      const endIso = campusToIso(date, endTime)
      const [bookings, blocks] = await Promise.all([
        supabase
          .from('confirmed_bookings')
          .select('room_id')
          .eq('status', 'confirmed')
          .lt('start_at', endIso)
          .gt('end_at', startIso),
        supabase.from('room_blocks').select('room_id').lt('start_at', endIso).gt('end_at', startIso),
      ])
      if (cancelled) return
      const ids = new Set<string>()
      ;[...(bookings.data ?? []), ...(blocks.data ?? [])].forEach((r) => ids.add((r as { room_id: string }).room_id))
      setBusyRoomIds(ids)
    }
    run()
    return () => {
      cancelled = true
    }
  }, [windowReady, date, startTime, endTime])

  const facilityOptions = useMemo(() => {
    const names = new Set<string>()
    rooms.forEach((r) => r.room_facilities?.forEach((f) => f.facility_catalog && names.add(f.facility_catalog.name)))
    return Array.from(names).sort()
  }, [rooms])

  const filtered = rooms.filter((room) => {
    const q = query.trim().toLowerCase()
    if (
      q &&
      !(
        room.name.toLowerCase().includes(q) ||
        room.room_code.toLowerCase().includes(q) ||
        room.building.toLowerCase().includes(q) ||
        (room.facility_units?.name ?? '').toLowerCase().includes(q)
      )
    ) {
      return false
    }
    if (roomType !== 'all' && room.room_type !== roomType) return false
    if (ownerType !== 'all' && room.facility_units?.unit_type !== ownerType) return false
    if (minCapacity && room.capacity < Number(minCapacity)) return false
    if (facility !== 'all' && !room.room_facilities?.some((f) => f.facility_catalog?.name === facility)) return false
    if (windowReady && busyRoomIds.has(room.id)) return false
    return true
  })

  const clearFilters = () => {
    setQuery('')
    setRoomType('all')
    setOwnerType('all')
    setMinCapacity('')
    setFacility('all')
    setDate('')
    setStartTime('')
    setEndTime('')
    setBusyRoomIds(new Set())
  }

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Rooms</h1>

        <div className="glass-card rounded-2xl p-4 mt-6 border border-slate-200/80 dark:border-slate-800">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="relative md:col-span-6">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="search"
                aria-label="Search rooms"
                placeholder="Name, code, building, or owner"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={`${selectClass} pl-10`}
              />
            </div>
            <select aria-label="Room type" value={roomType} onChange={(e) => setRoomType(e.target.value)} className={`${selectClass} md:col-span-2`}>
              <option value="all">All types</option>
              {Object.entries(ROOM_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <select aria-label="Owner" value={ownerType} onChange={(e) => setOwnerType(e.target.value)} className={`${selectClass} md:col-span-2`}>
              <option value="all">Central + dept.</option>
              <option value="central">Central</option>
              <option value="department">Departmental</option>
            </select>
            <input
              type="number"
              min={1}
              aria-label="Minimum capacity"
              placeholder="Min seats"
              value={minCapacity}
              onChange={(e) => setMinCapacity(e.target.value)}
              className={`${selectClass} md:col-span-2`}
            />

            <select aria-label="Facility" value={facility} onChange={(e) => setFacility(e.target.value)} className={`${selectClass} md:col-span-4`}>
              <option value="all">Any facility</option>
              {facilityOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            <input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} className={`${selectClass} md:col-span-3`} />
            <input type="time" aria-label="From" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={`${selectClass} md:col-span-2`} />
            <input type="time" aria-label="To" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={`${selectClass} md:col-span-2`} />
            <Button variant="ghost" size="sm" onClick={clearFilters} className="md:col-span-1">Clear</Button>
          </div>
          {date && !windowReady && (
            <p className="text-xs text-slate-500 mt-2">Add a start and end time to hide rooms that are taken.</p>
          )}
        </div>

        <p className="text-xs text-slate-500 mt-5 mb-3" aria-live="polite">
          {loading ? 'Loading…' : `${filtered.length} room${filtered.length === 1 ? '' : 's'}`}
        </p>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-56 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 rounded-2xl border border-red-200 bg-red-50 text-sm text-red-800">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center rounded-2xl glass-card border border-dashed border-slate-300 dark:border-slate-700">
            <DoorOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {rooms.length === 0 ? 'No rooms have been added yet' : 'No rooms match these filters'}
            </h2>
            {rooms.length > 0 && (
              <Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>Clear filters</Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((room) => (
              <RoomCard key={room.id} room={room} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
