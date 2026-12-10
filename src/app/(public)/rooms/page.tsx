'use client'

import React, { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Search, DoorOpen, LayoutGrid, List, X, Users, Building2, MapPin } from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'
import { RoomCard, type RoomListItem } from '@/frontend/components/rooms/RoomCard'
import { ROOM_TYPE_LABELS, formatFloor } from '@/shared/booking/utils'

const selectClass =
  'w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]'

const INITIAL_ROOMS_URL = '/api/rooms?sort=name_asc'

function RoomsCatalogContent() {
  const searchParams = useSearchParams()

  const [rooms, setRooms] = useState<RoomListItem[]>(
    () => getCachedApiData<{ rooms: RoomListItem[] }>(INITIAL_ROOMS_URL)?.rooms ?? []
  )
  const [facilityOptions, setFacilityOptions] = useState<string[]>(
    () =>
      getCachedApiData<{ facilityCatalog?: { name: string }[] }>(
        INITIAL_ROOMS_URL
      )?.facilityCatalog?.map((f) => f.name) ?? []
  )
  const [departments, setDepartments] = useState<{ id?: string; name: string; code: string }[]>(
    () =>
      getCachedApiData<{ departments: { id: string; name: string; code: string }[] }>(
        '/api/departments'
      )?.departments ?? []
  )
  const [loading, setLoading] = useState(
    () => !getCachedApiData<{ rooms: RoomListItem[] }>(INITIAL_ROOMS_URL)
  )
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState(() => searchParams.get('q') ?? '')
  const [roomType, setRoomType] = useState(() => searchParams.get('roomType') ?? 'all')
  const [ownerType, setOwnerType] = useState('all')
  const [selectedDept, setSelectedDept] = useState('all')
  const [minCapacity, setMinCapacity] = useState(() => searchParams.get('minCapacity') ?? '')
  const [facility, setFacility] = useState('all')
  const [date, setDate] = useState(() => searchParams.get('date') ?? '')
  const [startTime, setStartTime] = useState(() => searchParams.get('startTime') ?? '')
  const [endTime, setEndTime] = useState(() => searchParams.get('endTime') ?? '')
  const [sort, setSort] = useState<'name_asc' | 'capacity_desc' | 'capacity_asc'>('name_asc')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  useEffect(() => {
    apiFetch<{ departments: { id: string; name: string; code: string }[] }>('/api/departments')
      .then((res) => setDepartments(res.departments ?? []))
      .catch(() => {})
  }, [])

  const loadRooms = useCallback(async () => {
    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    if (roomType !== 'all') params.set('roomType', roomType)
    if (ownerType !== 'all') params.set('ownerType', ownerType)
    if (ownerType === 'department' && selectedDept !== 'all') {
      params.set('department', selectedDept)
    }
    if (minCapacity) params.set('minCapacity', minCapacity)
    if (facility !== 'all') params.set('facility', facility)
    if (date && startTime && endTime && endTime > startTime) {
      params.set('date', date)
      params.set('startTime', startTime)
      params.set('endTime', endTime)
    }
    params.set('sort', sort)

    const url = `/api/rooms?${params.toString()}`
    const cached = getCachedApiData<{
      rooms: RoomListItem[]
      facilityCatalog?: { name: string }[]
    }>(url)
    if (cached) {
      setRooms(cached.rooms ?? [])
      setLoading(false)
    } else {
      setLoading(true)
    }
    setError(null)
    try {
      const res = await apiFetch<{
        rooms: RoomListItem[]
        facilityCatalog: { name: string }[]
      }>(url)

      setRooms(res.rooms ?? [])
      if (res.facilityCatalog && res.facilityCatalog.length > 0) {
        setFacilityOptions(res.facilityCatalog.map((f) => f.name))
      }
    } catch {
      if (!cached) {
        setError('Could not load rooms. Try again in a moment.')
      }
    } finally {
      setLoading(false)
    }
  }, [query, roomType, ownerType, selectedDept, minCapacity, facility, date, startTime, endTime, sort])

  useEffect(() => {
    const delay = query.trim().length > 0 ? 180 : 0
    const t = window.setTimeout(() => {
      void loadRooms()
    }, delay)
    return () => window.clearTimeout(t)
  }, [loadRooms, query])

  const windowReady = Boolean(date && startTime && endTime && endTime > startTime)

  const clearFilters = () => {
    setQuery('')
    setRoomType('all')
    setOwnerType('all')
    setSelectedDept('all')
    setMinCapacity('')
    setFacility('all')
    setDate('')
    setStartTime('')
    setEndTime('')
    setSort('name_asc')
  }

  const activeChips: { label: string; onClear: () => void }[] = []
  if (query.trim()) activeChips.push({ label: `Search: "${query.trim()}"`, onClear: () => setQuery('') })
  if (roomType !== 'all') activeChips.push({ label: `Type: ${ROOM_TYPE_LABELS[roomType] ?? roomType}`, onClear: () => setRoomType('all') })
  if (ownerType !== 'all') activeChips.push({ label: `Owner: ${ownerType}`, onClear: () => { setOwnerType('all'); setSelectedDept('all') } })
  if (ownerType === 'department' && selectedDept !== 'all') activeChips.push({ label: `Dept: ${selectedDept}`, onClear: () => setSelectedDept('all') })
  if (minCapacity) activeChips.push({ label: `Min seats: ${minCapacity}`, onClear: () => setMinCapacity('') })
  if (facility !== 'all') activeChips.push({ label: `Facility: ${facility}`, onClear: () => setFacility('all') })
  if (windowReady) activeChips.push({ label: `Window: ${date} ${startTime}–${endTime}`, onClear: () => { setDate(''); setStartTime(''); setEndTime('') } })

  return (
    <div className="min-h-screen bg-[var(--background)] py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            Rooms directory
          </h1>
          <div className="flex items-center gap-2">
            <select
              aria-label="Sort rooms"
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
            >
              <option value="name_asc">Sort: Name (A–Z)</option>
              <option value="capacity_desc">Sort: Capacity (High–Low)</option>
              <option value="capacity_asc">Sort: Capacity (Low–High)</option>
            </select>
            <div className="flex rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#0F3A60] dark:bg-[#1E5F9A] text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#0F3A60] dark:bg-[#1E5F9A] text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <List className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="surface-card p-4 mt-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className={`relative ${ownerType === 'department' ? 'md:col-span-4' : 'md:col-span-6'}`}>
              <Search className="w-3.5 h-3.5 absolute left-3 top-2 text-slate-400" strokeWidth={1.75} />
              <input
                type="search"
                aria-label="Search rooms"
                placeholder="Name, code, building, or owner"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={`${selectClass} pl-8`}
              />
            </div>
            <select aria-label="Room type" value={roomType} onChange={(e) => setRoomType(e.target.value)} className={`${selectClass} md:col-span-2`}>
              <option value="all">All types</option>
              {Object.entries(ROOM_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <select
              aria-label="Owner"
              value={ownerType}
              onChange={(e) => {
                setOwnerType(e.target.value)
                if (e.target.value !== 'department') setSelectedDept('all')
              }}
              className={`${selectClass} md:col-span-2`}
            >
              <option value="all">Central + dept.</option>
              <option value="central">Central</option>
              <option value="department">Departmental</option>
            </select>

            {ownerType === 'department' && (
              <select
                aria-label="Department"
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className={`${selectClass} md:col-span-2 border-[#0F3A60] font-medium text-[#0F3A60] dark:text-[#60A5FA]`}
              >
                <option value="all">All departments</option>
                {departments.map((dept) => (
                  <option key={dept.code} value={dept.code}>{dept.code}</option>
                ))}
              </select>
            )}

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
            <Button variant="ghost" size="sm" onClick={clearFilters} className="md:col-span-1">
              Clear
            </Button>
          </div>

          {date && !windowReady && (
            <p className="text-xs text-slate-500 mt-2">
              Add both start and end times to filter out rooms with conflicting reservations or blocks.
            </p>
          )}

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-[var(--border)]">
              {activeChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.onClear}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] border border-[var(--border)]"
                >
                  {chip.label}
                  <X className="w-3 h-3" strokeWidth={1.75} />
                </button>
              ))}
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 underline ml-1"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 mt-5 mb-3 tabular-nums" aria-live="polite">
          {loading ? 'Loading rooms...' : `${rooms.length} room${rooms.length === 1 ? '' : 's'} shown`}
        </p>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-52 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
            ))}
          </div>
        ) : error ? (
          <div className="p-6 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] text-sm text-[var(--danger)] flex items-center justify-between">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={loadRooms}>Retry</Button>
          </div>
        ) : rooms.length === 0 ? (
          <div className="surface-card p-12 text-center border-dashed">
            <DoorOpen className="w-9 h-9 text-slate-400 mx-auto mb-3" strokeWidth={1.75} />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">No rooms match these filters</h2>
            <p className="text-xs text-slate-500 mt-1">Try broadening your capacity, facility, or date and time criteria.</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>Clear filters</Button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {rooms.map((room) => (
              <Link
                key={room.id}
                href={`/rooms/${encodeURIComponent(room.room_code)}`}
                className="block surface-card surface-card-interactive p-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-xs font-semibold px-2 py-0.5 rounded bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA]">
                        {room.room_code}
                      </span>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">{room.name}</h3>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                      <span className="inline-flex items-center"><Building2 className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} />{room.facility_units?.name ?? 'Unassigned'}</span>
                      <span className="inline-flex items-center"><MapPin className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} />{room.building}{formatFloor(room.floor) ? `, ${formatFloor(room.floor)}` : ''}</span>
                      <span className="inline-flex items-center"><Users className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} />{room.capacity} seats</span>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {room.booking_enabled ? (
                      <Badge variant="success">Open for requests</Badge>
                    ) : (
                      <Badge variant="neutral">Not bookable</Badge>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function RoomsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="h-28 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] mb-6" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-52 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]" />
            ))}
          </div>
        </div>
      }
    >
      <RoomsCatalogContent />
    </Suspense>
  )
}
