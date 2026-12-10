'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  DoorOpen,
  Search,
  Users,
  Info,
  GraduationCap,
  Building2,
  Monitor,
  Presentation,
  Mic2,
} from 'lucide-react'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { useLocale } from '@/frontend/components/i18n/LocaleProvider'
import { Button } from '@/frontend/components/ui/button'
import { RoomCard, type RoomListItem } from '@/frontend/components/rooms/RoomCard'

const HOME_ROOMS_URL = '/api/rooms?bookingEnabled=true&limit=100'

interface MyRequestSummary {
  id: string
  status: string
}

const SPACE_CATEGORIES = [
  {
    key: 'classroom',
    label: 'Classrooms',
    icon: Building2,
    iconBg: 'bg-[#E6EFF8] dark:bg-[#132946]',
    iconText: 'text-[#0C2D57] dark:text-[#60A5FA]',
    topBorder: 'border-t-[#0C2D57] dark:border-t-[#60A5FA]',
    pillClass: 'bg-[#EBF3FA] text-[#0C2D57] dark:bg-[#132946] dark:text-[#93C5FD]',
  },
  {
    key: 'laboratory',
    label: 'Laboratories',
    icon: Monitor,
    iconBg: 'bg-[#E6F5F3] dark:bg-[#0D2E2C]',
    iconText: 'text-[#0F766E] dark:text-[#2DD4BF]',
    topBorder: 'border-t-[#0F766E] dark:border-t-[#2DD4BF]',
    pillClass: 'bg-[#E6F5F3] text-[#0F766E] dark:bg-[#0D2E2C] dark:text-[#5EEAD4]',
  },
  {
    key: 'seminar_room',
    label: 'Seminar rooms',
    icon: Presentation,
    iconBg: 'bg-[#E8F1FC] dark:bg-[#14294A]',
    iconText: 'text-[#1E5F9A] dark:text-[#60A5FA]',
    topBorder: 'border-t-[#1E5F9A] dark:border-t-[#60A5FA]',
    pillClass: 'bg-[#E8F1FC] text-[#1E5F9A] dark:bg-[#14294A] dark:text-[#93C5FD]',
  },
  {
    key: 'auditorium',
    label: 'Auditoriums',
    icon: Mic2,
    iconBg: 'bg-[#EEF0FA] dark:bg-[#1D2345]',
    iconText: 'text-[#3730A3] dark:text-[#A5B4FC]',
    topBorder: 'border-t-[#3730A3] dark:border-t-[#818CF8]',
    pillClass: 'bg-[#EEF0FA] text-[#3730A3] dark:bg-[#1D2345] dark:text-[#C7D2FE]',
  },
]

export default function HomePage() {
  const router = useRouter()
  const { user, isLoaded } = useAuth()
  const { locale, t } = useLocale()

  const [rooms, setRooms] = useState<RoomListItem[]>(
    () => getCachedApiData<{ rooms: RoomListItem[] }>(HOME_ROOMS_URL)?.rooms ?? []
  )
  const [loading, setLoading] = useState(
    () => !getCachedApiData<{ rooms: RoomListItem[] }>(HOME_ROOMS_URL)
  )
  const [myRequests, setMyRequests] = useState<MyRequestSummary[]>([])

  // Hero Search Panel state
  const [keyword, setKeyword] = useState('')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [attendees, setAttendees] = useState('')

  useEffect(() => {
    const loadRooms = async () => {
      try {
        const res = await apiFetch<{ rooms: RoomListItem[] }>(HOME_ROOMS_URL)
        setRooms(res.rooms ?? [])
      } catch {
        setRooms((prev) => prev)
      } finally {
        setLoading(false)
      }
    }
    void loadRooms()
  }, [])

  useEffect(() => {
    if (!isLoaded || !user) return
    let active = true
    apiFetch<{ requests: MyRequestSummary[] }>('/api/booking-requests/mine')
      .then((res) => {
        if (active) setMyRequests(res.requests ?? [])
      })
      .catch(() => {
        if (active) setMyRequests([])
      })
    return () => {
      active = false
    }
  }, [isLoaded, user])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (keyword.trim()) params.set('q', keyword.trim())
    if (attendees.trim()) params.set('minCapacity', attendees.trim())
    if (date) params.set('date', date)
    if (startTime) params.set('startTime', startTime)
    if (endTime) params.set('endTime', endTime)
    const qs = params.toString()
    router.push(qs ? `/rooms?${qs}` : '/rooms')
  }

  const needsChangesCount = myRequests.filter(
    (r) => r.status === 'changes_requested' || r.status === 'returned'
  ).length
  const inReviewCount = myRequests.filter((r) =>
    ['submitted', 'under_review', 'pending_approval'].includes(r.status)
  ).length
  const confirmedCount = myRequests.filter((r) => r.status === 'approved').length

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const r of rooms) {
      counts[r.room_type] = (counts[r.room_type] || 0) + 1
    }
    return counts
  }, [rooms])

  const featuredRooms = useMemo(() => rooms.slice(0, 6), [rooms])

  return (
    <div className="min-h-screen bg-[var(--background)]">
      {/* Signed-in Applicant Status Callout */}
      {user && myRequests.length > 0 && (
        <div className="border-b border-[var(--border)] bg-[var(--surface)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4 text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-white">
                {t('Your request summary:', 'আপনার আবেদনের সারসংক্ষেপ:')}
              </span>
              {needsChangesCount > 0 && (
                <span className="text-[var(--warning)] font-medium tabular-nums">
                  {needsChangesCount} returned for edits
                </span>
              )}
              <span className="tabular-nums">{inReviewCount} in review</span>
              <span className="text-[var(--success)] font-medium tabular-nums">
                {confirmedCount} confirmed
              </span>
            </div>
            <Link
              href="/my-requests"
              className="font-medium text-[#0F3A60] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
            >
              <span>{t('Open my requests', 'আমার আবেদনসমূহ')}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>
        </div>
      )}

      {/* Hero Section (7/5 Split + Category Strip) */}
      <section className="py-6 md:py-8 border-b border-[var(--border)] bg-[#EEF2F7] dark:bg-[#0D1526]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left Intro & Primary Actions */}
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#EBF3FA] dark:bg-[#10253E] border border-[#BFD6EC] dark:border-[#1E3F66] border-l-[3px] border-l-[#0F766E]">
                <span className="w-4 h-4 rounded bg-[#0C2D57] dark:bg-[#1E5F9A] text-white flex items-center justify-center shrink-0">
                  <GraduationCap className="w-3 h-3" strokeWidth={1.75} />
                </span>
                <span className="text-[11px] font-semibold text-[#0C2D57] dark:text-[#DBEAFE]">
                  {t(
                    'Rajshahi University of Engineering & Technology',
                    'রাজশাহী প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয়'
                  )}
                  <span className="mx-1.5 text-[#0F766E] dark:text-[#2DD4BF]">·</span>
                  <span className="text-[#0F766E] dark:text-[#2DD4BF] font-semibold">
                    {t('RUET', 'রুয়েট')}
                  </span>
                </span>
              </div>

              <h1 className="font-heading text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-[-0.03em] leading-[1.12] text-[#0C2D57] dark:text-[#F0F6FF]">
                {locale === 'bn' ? (
                  <>
                    ক্যাম্পাস কক্ষ সংরক্ষণ করুন,{' '}
                    <span className="text-[#0F766E] dark:text-[#38BDF8]">সহজেই।</span>
                  </>
                ) : (
                  <>
                    Book Campus Spaces,{' '}
                    <span className="text-[#0F766E] dark:text-[#38BDF8]">Effortlessly.</span>
                  </>
                )}
              </h1>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">
                {t(
                  'Discover and reserve classrooms, seminar halls, auditoriums, and university facilities — all in one place.',
                  'ক্লাসরুম, সেমিনার হল, অডিটোরিয়াম ও বিশ্ববিদ্যালয়ের সকল সুবিধা এক জায়গায় খুঁজুন এবং সংরক্ষণ করুন।'
                )}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                <Link href="/rooms">
                  <Button variant="primary" size="md">
                    <span>{t('Explore Spaces', 'কক্ষসমূহ দেখুন')}</span>
                    <ArrowRight className="w-4 h-4 ml-1.5" strokeWidth={1.75} />
                  </Button>
                </Link>
                <Link href="/my-requests">
                  <Button variant="outline" size="md">
                    {t('My Bookings', 'আমার আবেদন')}
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right Search Room Panel */}
            <div className="lg:col-span-5">
              <form
                onSubmit={handleSearch}
                className="surface-card border-t-[3px] border-t-[#0C2D57] dark:border-t-[#38BDF8] p-4 space-y-2.5 bg-[var(--surface)]"
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                  <h2 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-[#E8EFF6] dark:bg-[#172A45] flex items-center justify-center shrink-0">
                      <Search className="w-3.5 h-3.5 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} />
                    </span>
                    <span>{t('Search rooms', 'কক্ষ খুঁজুন')}</span>
                  </h2>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    BST (UTC+6)
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="home-keyword"
                    className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    Keyword or code
                  </label>
                  <input
                    id="home-keyword"
                    type="search"
                    placeholder="e.g. CSE-302, Auditorium"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900/80 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="home-date"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      Date
                    </label>
                    <input
                      id="home-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900/80 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="home-attendees"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      Seats
                    </label>
                    <input
                      id="home-attendees"
                      type="number"
                      min={1}
                      placeholder="40"
                      value={attendees}
                      onChange={(e) => setAttendees(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900/80 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="home-start"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      Start (BST)
                    </label>
                    <input
                      id="home-start"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900/80 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="home-end"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      End (BST)
                    </label>
                    <input
                      id="home-end"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900/80 text-xs text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
                    />
                  </div>
                </div>

                <Button type="submit" variant="primary" size="sm" className="w-full py-2 text-xs">
                  <Search className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
                  {t('Search rooms', 'কক্ষ খুঁজুন')}
                </Button>
              </form>
            </div>
          </div>

          {/* 4-Column Space Category Strip */}
          <div className="pt-5 mt-6 border-t border-slate-300/70 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {SPACE_CATEGORIES.map((cat) => {
              const Icon = cat.icon
              const count = categoryCounts[cat.key] ?? 0
              return (
                <Link
                  key={cat.key}
                  href={`/rooms?roomType=${cat.key}`}
                  className={`group surface-card surface-card-interactive border-t-[3px] ${cat.topBorder} p-4 bg-[var(--surface)] flex flex-col justify-between gap-3`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`w-9 h-9 rounded-lg ${cat.iconBg} ${cat.iconText} flex items-center justify-center shrink-0`}>
                      <Icon className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${cat.pillClass}`}>
                      {loading ? '—' : `${count} open`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {cat.label}
                    </span>
                    <ArrowRight
                      className="w-4 h-4 text-slate-500 group-hover:text-[#0C2D57] dark:group-hover:text-[#60A5FA] group-hover:translate-x-0.5 transition-all shrink-0"
                      strokeWidth={1.75}
                    />
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* Compact Reservation Process Strip */}
      <section className="py-4 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="font-semibold text-slate-900 dark:text-white">Process:</span>
            <span>1. Check schedule</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span>2. Submit request</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span>3. Unit approval</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span>4. Confirmed slip</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <Info className="w-3.5 h-3.5 text-[#0F3A60] dark:text-[#60A5FA] shrink-0" strokeWidth={1.75} />
            Approval required before a booking is confirmed.
          </span>
        </div>
      </section>

      {/* Open For Requests Catalog Preview */}
      <section className="py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              {t('Open for requests', 'আবেদনের জন্য উন্মুক্ত কক্ষ')}
            </h2>
            <Link
              href="/rooms"
              className="text-sm font-medium text-[#0F3A60] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
            >
              <span>All rooms</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]"
                />
              ))}
            </div>
          ) : featuredRooms.length === 0 ? (
            <div className="surface-card p-10 text-center border-dashed">
              <DoorOpen className="w-9 h-9 text-slate-400 mx-auto mb-2.5" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                No rooms are open for requests yet
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredRooms.map((room) => (
                <RoomCard key={room.id} room={room} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Compact Student Clubs Bar (students and visitors only) */}
      {(!user || user.userCategory === 'student') && (
        <section className="pb-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="surface-card border-l-[3px] border-l-[#0F766E] dark:border-l-[#2DD4BF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[var(--brand-primary-soft)] text-[#0C2D57] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  Booking for a registered student club?
                </h2>
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <Link href="/organizations/register">
                  <Button variant="primary" size="sm">
                    Register a club
                  </Button>
                </Link>
                <Link href="/organizations">
                  <Button variant="outline" size="sm">
                    Browse clubs
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
