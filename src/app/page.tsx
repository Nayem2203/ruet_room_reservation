'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, DoorOpen, Search, ShieldCheck, Users } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { RoomCard, type RoomListItem } from '@/components/rooms/RoomCard'

export default function HomePage() {
  const [rooms, setRooms] = useState<RoomListItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const { data } = await supabase
        .from('rooms')
        .select('*, facility_units(name, unit_type), room_facilities(quantity, facility_catalog(name))')
        .eq('is_active', true)
        .eq('booking_enabled', true)
        .order('name', { ascending: true })
        .limit(6)
      setRooms((data ?? []) as unknown as RoomListItem[])
      setLoading(false)
    }
    load()
  }, [])

  return (
    <div className="min-h-screen bg-ambient-glow">
      <section className="pt-14 pb-16 md:pt-24 md:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
            Rajshahi University of Engineering &amp; Technology
          </p>
          <h1 className="mt-3 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.1]">
            Book a room on campus
          </h1>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link href="/rooms">
              <Button variant="primary" size="lg" className="w-full sm:w-auto shadow-lg shadow-blue-600/25">
                <Search className="w-4 h-4 mr-2" /> Find a room
              </Button>
            </Link>
            <Link href="/my-requests">
              <Button variant="outline" size="lg" className="w-full sm:w-auto">My bookings</Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-12 border-t border-slate-200/70 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-6">
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Open for requests</h2>
            <Link href="/rooms" className="text-sm font-semibold text-[#1D4ED8] dark:text-[#60A5FA] inline-flex items-center">
              All rooms <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => <div key={i} className="h-56 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />)}
            </div>
          ) : rooms.length === 0 ? (
            <div className="p-12 text-center rounded-2xl glass-card border border-dashed border-slate-300 dark:border-slate-700">
              <DoorOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">No rooms are open for requests yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map((room) => <RoomCard key={room.id} room={room} />)}
            </div>
          )}
        </div>
      </section>

      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-r from-[#0B2559] via-[#1D4ED8] to-[#0F766E] p-8 md:p-12 text-white shadow-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium mb-3 text-teal-200">
              <ShieldCheck className="w-3.5 h-3.5" /> Clubs
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">Booking for a club?</h2>
            <p className="mt-2 text-sm text-blue-100 max-w-xl">Register it, get verified, then request rooms in its name.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/organizations/register">
                <Button variant="secondary" size="md" className="font-bold text-xs bg-white text-[#0B2559] hover:bg-slate-100">Register a club</Button>
              </Link>
              <Link href="/organizations">
                <Button variant="outline" size="md" className="text-xs text-white border-white/30 hover:bg-white/10">
                  <Users className="w-4 h-4 mr-1.5" /> Browse clubs
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
