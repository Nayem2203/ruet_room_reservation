'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, DoorOpen, FileText, Users, User } from 'lucide-react'
import { useLocale } from '@/frontend/components/i18n/LocaleProvider'
import { useAuth } from '@/frontend/hooks/use-auth'

const AUTH_PREFIXES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/confirm-pending',
  '/access-denied',
  '/session-expired',
]

export function MobileBottomNav() {
  const pathname = usePathname()
  const { t } = useLocale()
  const { user } = useAuth()

  if (
    pathname.startsWith('/admin') ||
    pathname.endsWith('/document') ||
    AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return null
  }

  const showClubs = !user || user.userCategory === 'student'

  const tabs = [
    { href: '/', label: t('Home', 'হোম'), icon: Home, match: (p: string) => p === '/' },
    { href: '/rooms', label: t('Rooms', 'কক্ষসমূহ'), icon: DoorOpen, match: (p: string) => p.startsWith('/rooms') },
    {
      href: '/my-requests',
      label: t('Requests', 'আবেদন'),
      icon: FileText,
      match: (p: string) => p.startsWith('/my-requests') || p.startsWith('/requests'),
    },
    ...(showClubs
      ? [{ href: '/organizations', label: t('Clubs', 'ক্লাব'), icon: Users, match: (p: string) => p.startsWith('/organizations') }]
      : []),
    { href: '/profile', label: t('Profile', 'প্রোফাইল'), icon: User, match: (p: string) => p.startsWith('/profile') },
  ]

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
    >
      <div className={`grid ${showClubs ? 'grid-cols-5' : 'grid-cols-4'} h-16 max-w-lg mx-auto`}>
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active = tab.match(pathname)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] transition-colors ${
                active
                  ? 'text-[#0F3A60] dark:text-[#60A5FA] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={active ? 2.2 : 1.75} />
              <span className="truncate">{tab.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
