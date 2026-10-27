'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Building2,
  Search,
  Users,
  ShieldCheck,
  ArrowRight,
  Tv,
  Mic2,
  Wind,
  Wifi,
  MapPin,
  Clock
} from 'lucide-react'
import { Button } from '@/components/ui/button'

interface FacilityItem {
  id: string
  name: string
  code: string
  category: 'auditorium' | 'seminar' | 'conference' | 'classroom' | 'lab'
  unitName: string
  capacity: number
  building: string
  amenities: { icon: string; label: string }[]
  status: 'available' | 'reserved'
  nextAvailable: string
}

const SAMPLE_FACILITIES: FacilityItem[] = [
  {
    id: 'room-1',
    name: 'RUET Central Auditorium',
    code: 'AUD-CENTRAL',
    category: 'auditorium',
    unitName: 'Directorate of Students Welfare (DSW)',
    capacity: 750,
    building: 'Central Campus Complex',
    amenities: [
      { icon: 'wind', label: 'Central AC' },
      { icon: 'mic', label: 'Concert Sound PA' },
      { icon: 'tv', label: 'Dual Laser Projectors' },
      { icon: 'wifi', label: 'Gigabit Campus Wi-Fi' },
    ],
    status: 'available',
    nextAvailable: 'Available Today',
  },
  {
    id: 'room-2',
    name: 'CSE Seminar & Presentation Hall',
    code: 'CSE-SEM-301',
    category: 'seminar',
    unitName: 'Department of Computer Science & Engineering',
    capacity: 120,
    building: 'CSE Building, 3rd Floor',
    amenities: [
      { icon: 'wind', label: 'Split AC' },
      { icon: 'tv', label: 'Smart Interactive Board' },
      { icon: 'mic', label: 'Wireless Microphones' },
      { icon: 'wifi', label: 'High-Speed Wi-Fi' },
    ],
    status: 'available',
    nextAvailable: 'Available from 2:00 PM',
  },
  {
    id: 'room-3',
    name: 'EEE Department Conference Room',
    code: 'EEE-CONF-102',
    category: 'conference',
    unitName: 'Department of Electrical & Electronic Engineering',
    capacity: 50,
    building: 'EEE Building, Ground Floor',
    amenities: [
      { icon: 'wind', label: 'Dual AC' },
      { icon: 'tv', label: '4K Display & VC' },
      { icon: 'mic', label: 'Conference Round Table PA' },
    ],
    status: 'available',
    nextAvailable: 'Available Today',
  },
  {
    id: 'room-4',
    name: 'Central Library Audio-Visual Hall',
    code: 'LIB-AV-201',
    category: 'seminar',
    unitName: 'Central Library Administration',
    capacity: 90,
    building: 'Central Library, 2nd Floor',
    amenities: [
      { icon: 'wind', label: 'AC' },
      { icon: 'tv', label: 'Overhead Projector' },
      { icon: 'mic', label: 'Acoustic Sound' },
    ],
    status: 'available',
    nextAvailable: 'Available Today',
  },
  {
    id: 'room-5',
    name: 'Civil Engineering Multi-Purpose Gallery',
    code: 'CE-GAL-101',
    category: 'classroom',
    unitName: 'Department of Civil Engineering',
    capacity: 160,
    building: 'Civil Engineering Building',
    amenities: [
      { icon: 'wind', label: 'AC' },
      { icon: 'tv', label: 'Dual Screen Projector' },
      { icon: 'mic', label: 'Podium Microphone' },
    ],
    status: 'available',
    nextAvailable: 'Available from 4:30 PM',
  },
  {
    id: 'room-6',
    name: 'Mechanical Engineering Research Colloquium',
    code: 'ME-COLL-204',
    category: 'conference',
    unitName: 'Department of Mechanical Engineering',
    capacity: 70,
    building: 'Mechanical Building, 2nd Floor',
    amenities: [
      { icon: 'wind', label: 'AC' },
      { icon: 'tv', label: 'Projector & Screen' },
      { icon: 'wifi', label: 'Campus Wi-Fi' },
    ],
    status: 'available',
    nextAvailable: 'Available Tomorrow',
  },
]

export default function HomePage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [minCapacity, setMinCapacity] = useState<number>(0)

  const filteredFacilities = SAMPLE_FACILITIES.filter((facility) => {
    const matchesSearch =
      facility.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      facility.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      facility.unitName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      facility.building.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesCategory =
      selectedCategory === 'all' || facility.category === selectedCategory

    const matchesCapacity = facility.capacity >= minCapacity

    return matchesSearch && matchesCategory && matchesCapacity
  })

  return (
    <div className="min-h-screen bg-ambient-glow">
      {/* 1. Hero Section */}
      <section className="relative pt-12 pb-20 md:pt-20 md:pb-28 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            {/* RUET Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/80 text-[#1D4ED8] dark:text-[#60A5FA] text-xs font-semibold shadow-sm mb-6 animate-fade-in">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Rajshahi University of Engineering & Technology
              <span className="text-slate-400">•</span>
              <span className="text-slate-600 dark:text-slate-300 font-medium">Official Portal</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
              Reserve Campus Rooms, Labs & Auditoriums{' '}
              <span className="bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#0D9488] bg-clip-text text-transparent">
                with Precision
              </span>
            </h1>

            {/* Subtitle */}
            <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
              Seamlessly request, schedule, and approve academic and central facilities across RUET.
              Built for students, faculty, departments, and university-recognized clubs.
            </p>

            {/* Action Buttons */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <a href="#explore-facilities">
                <Button variant="primary" size="lg" className="w-full sm:w-auto shadow-lg shadow-blue-600/25">
                  <Search className="w-4 h-4 mr-2" />
                  Explore Available Rooms
                </Button>
              </a>
              <Link href="/organizations">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  <Users className="w-4 h-4 mr-2 text-[#0F766E]" />
                  Clubs & Organizations
                </Button>
              </Link>
              <Link href="/organizations/register">
                <Button variant="ghost" size="lg" className="w-full sm:w-auto text-slate-700 dark:text-slate-300">
                  Register New Club <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </Link>
            </div>

            {/* Quick Stat Highlights */}
            <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="glass-card p-4 rounded-2xl text-left border border-slate-200/80 dark:border-slate-800">
                <div className="text-2xl font-black text-[#1D4ED8] dark:text-[#60A5FA]">18</div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">Departments</div>
                <div className="text-[11px] text-slate-500">Across 4 Engineering Faculties</div>
              </div>

              <div className="glass-card p-4 rounded-2xl text-left border border-slate-200/80 dark:border-slate-800">
                <div className="text-2xl font-black text-[#0F766E] dark:text-[#2DD4BF]">750+</div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">Auditorium Seats</div>
                <div className="text-[11px] text-slate-500">RUET Central Complex</div>
              </div>

              <div className="glass-card p-4 rounded-2xl text-left border border-slate-200/80 dark:border-slate-800">
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400">100%</div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">Conflict-Free</div>
                <div className="text-[11px] text-slate-500">GiST PostgreSQL Index</div>
              </div>

              <div className="glass-card p-4 rounded-2xl text-left border border-slate-200/80 dark:border-slate-800">
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400">DSW</div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">Official Recognition</div>
                <div className="text-[11px] text-slate-500">Digital Audit Permit</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Facility Search & Directory Explorer */}
      <section id="explore-facilities" className="py-12 border-t border-slate-200/70 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                Live Facility Directory
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                Browse Campus Spaces & Auditoriums
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Filter by capacity, room type, or search by department name and room code
              </p>
            </div>

            <div className="text-xs text-slate-500 font-medium">
              Showing <span className="font-bold text-slate-900 dark:text-white">{filteredFacilities.length}</span> facilities available
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="glass-card rounded-2xl p-4 mb-8 border border-slate-200/80 dark:border-slate-800">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              {/* Search input */}
              <div className="relative md:col-span-6">
                <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by room name, code (e.g. AUD-CENTRAL, CSE-SEM), or building..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              {/* Category selector */}
              <div className="md:col-span-3">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                >
                  <option value="all">All Room Types</option>
                  <option value="auditorium">Central Auditoriums</option>
                  <option value="seminar">Seminar Halls</option>
                  <option value="conference">Conference Rooms</option>
                  <option value="classroom">Galleries & Classrooms</option>
                </select>
              </div>

              {/* Capacity selector */}
              <div className="md:col-span-3">
                <select
                  value={minCapacity}
                  onChange={(e) => setMinCapacity(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                >
                  <option value={0}>Any Capacity</option>
                  <option value={50}>50+ Capacity</option>
                  <option value={100}>100+ Capacity</option>
                  <option value={200}>200+ Capacity</option>
                  <option value={500}>500+ Auditorium Capacity</option>
                </select>
              </div>
            </div>
          </div>

          {/* Facility Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredFacilities.map((facility) => (
              <div
                key={facility.id}
                className="glass-card rounded-2xl p-6 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between"
              >
                <div>
                  {/* Top Bar: Code & Capacity */}
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-[#60A5FA] border border-blue-200/50 dark:border-blue-800/50">
                      {facility.code}
                    </span>
                    <div className="flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <Users className="w-3.5 h-3.5 mr-1 text-[#0F766E]" />
                      {facility.capacity} Seats
                    </div>
                  </div>

                  {/* Room Title */}
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5 leading-snug">
                    {facility.name}
                  </h3>

                  {/* Location & Unit */}
                  <div className="space-y-1 mb-4 text-xs text-slate-500">
                    <div className="flex items-center">
                      <Building2 className="w-3.5 h-3.5 mr-1.5 text-slate-400 flex-shrink-0" />
                      <span className="truncate">{facility.unitName}</span>
                    </div>
                    <div className="flex items-center">
                      <MapPin className="w-3.5 h-3.5 mr-1.5 text-slate-400 flex-shrink-0" />
                      <span>{facility.building}</span>
                    </div>
                  </div>

                  {/* Amenities Pills */}
                  <div className="flex flex-wrap gap-1.5 mb-6">
                    {facility.amenities.map((item, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300 font-medium"
                      >
                        {item.icon === 'wind' && <Wind className="w-3 h-3 mr-1 text-sky-500" />}
                        {item.icon === 'tv' && <Tv className="w-3 h-3 mr-1 text-emerald-500" />}
                        {item.icon === 'mic' && <Mic2 className="w-3 h-3 mr-1 text-amber-500" />}
                        {item.icon === 'wifi' && <Wifi className="w-3 h-3 mr-1 text-indigo-500" />}
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Bottom Action Footer */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <Clock className="w-3.5 h-3.5 mr-1" />
                    {facility.nextAvailable}
                  </div>

                  <Link href={`/login?next=/rooms/${facility.id}`}>
                    <Button variant="primary" size="sm" className="text-xs">
                      Reserve Space
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {filteredFacilities.length === 0 && (
            <div className="p-12 text-center rounded-2xl glass-card border border-dashed border-slate-300 dark:border-slate-700">
              <Search className="w-10 h-10 text-slate-400 mx-auto mb-3 opacity-50" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">No Facilities Match Your Search</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Try clearing your search terms or lowering your minimum seat capacity filter.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4 text-xs"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedCategory('all')
                  setMinCapacity(0)
                }}
              >
                Reset Filters
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* 3. Three-Step Reservation Process */}
      <section className="py-16 bg-white/50 dark:bg-slate-900/40 border-t border-slate-200/70 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#2DD4BF]">
              Streamlined Lifecycle
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
              How Reservation Works at RUET
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              A transparent, audited 3-step workflow ensuring fair allocation of physical university resources
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="glass-card p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 relative">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-[#1D4ED8] dark:text-[#60A5FA] font-bold text-lg flex items-center justify-center mb-4">
                1
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                Search & Select Space
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Check schedule availability, seating capacity, multimedia amenities, and faculty rules without overlaps.
              </p>
            </div>

            <div className="glass-card p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 relative">
              <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-950/80 text-[#0F766E] dark:text-[#2DD4BF] font-bold text-lg flex items-center justify-center mb-4">
                2
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                Dual Booking Mode
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Submit as an individual student/faculty or select a verified university club where you hold official representative rights.
              </p>
            </div>

            <div className="glass-card p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 relative">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 font-bold text-lg flex items-center justify-center mb-4">
                3
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                Automated Approval & Permit
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Department Heads or DSW review digital documents and issue official confirmation permits with instant notifications.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Student Club & Society Callout */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-r from-[#0B2559] via-[#1D4ED8] to-[#0F766E] p-8 md:p-12 text-white shadow-xl relative overflow-hidden">
            <div className="relative z-10 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-medium mb-4">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-300" />
                <span>Directorate of Students Welfare (DSW) Accredited</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-snug">
                Represent a RUET Club or Technical Society?
              </h2>
              <p className="mt-3 text-sm text-blue-100 leading-relaxed">
                Register your student organization, upload advisor endorsement letters, and empower designated student representatives to book facilities on behalf of your club.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/organizations/register">
                  <Button variant="secondary" size="md" className="font-bold text-xs bg-white text-[#0B2559] hover:bg-slate-100">
                    Register Organization
                  </Button>
                </Link>
                <Link href="/organizations">
                  <Button variant="outline" size="md" className="text-xs text-white border-white/30 hover:bg-white/10">
                    Browse Verified Clubs
                  </Button>
                </Link>
              </div>
            </div>

            {/* Decorative background circle */}
            <div className="absolute -right-12 -bottom-12 w-80 h-80 rounded-full bg-white/5 blur-2xl pointer-events-none" />
          </div>
        </div>
      </section>
    </div>
  )
}
