'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useAuth } from '@/frontend/hooks/use-auth'
import { useLocale } from '@/frontend/components/i18n/LocaleProvider'
import { LanguageToggle } from '@/frontend/components/i18n/LanguageToggle'
import { ThemeToggle } from '@/frontend/components/theme/ThemeToggle'
import { NavLinkIndicator } from '@/frontend/components/layout/NavLinkIndicator'
import {
  Building2,
  User,
  LogOut,
  ShieldCheck,
  Menu,
  X,
  Bell,
  HelpCircle,
} from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'

export const Navbar: React.FC = () => {
  const router = useRouter()
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { t } = useLocale()

  const {
    user,
    unreadCount,
    isLoaded,
    canApprove,
    hasAdminAccess,
    signOut,
  } = useAuth()

  const handleSignOut = async () => {
    await signOut()
    setMobileMenuOpen(false)
    router.push('/login')
  }

  const isActive = (path: string) => pathname === path
  const badgeCount = unreadCount > 9 ? '9+' : unreadCount > 0 ? String(unreadCount) : null
  const showClubsNav = !user || user.userCategory === 'student'

  return (
    <header className="sticky top-0 z-50 w-full bg-[var(--surface)] border-b border-[var(--border)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-[52px] items-center gap-4">
          {/* Brand Lockup */}
          <Link href="/" className="flex items-center space-x-2 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#0C2D57] dark:bg-[#1E5F9A] flex items-center justify-center text-white">
              <Building2 className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <span className="font-heading font-bold text-sm sm:text-[15px] tracking-tight text-[#0C2D57] dark:text-white leading-none">
              {t('RUET Room Portal', 'রুয়েট কক্ষ পোর্টাল')}
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center space-x-1">
            <Link
              href="/rooms"
              className={`px-2.5 py-1 rounded-lg text-[13px] font-medium transition-colors inline-flex items-center gap-1.5 ${
                pathname.startsWith('/rooms')
                  ? 'text-[#0F3A60] bg-[var(--brand-primary-soft)] dark:text-[#60A5FA] font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{t('Rooms', 'কক্ষসমূহ')}</span>
              <NavLinkIndicator />
            </Link>
            {showClubsNav && (
              <Link
                href="/organizations"
                className={`px-2.5 py-1 rounded-lg text-[13px] font-medium transition-colors inline-flex items-center gap-1.5 ${
                  pathname.startsWith('/organizations')
                    ? 'text-[#0F3A60] bg-[var(--brand-primary-soft)] dark:text-[#60A5FA] font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>{t('Clubs & Orgs', 'ক্লাব ও সংগঠন')}</span>
                <NavLinkIndicator />
              </Link>
            )}

            {user && (
              <Link
                href="/my-requests"
                className={`px-2.5 py-1 rounded-lg text-[13px] font-medium transition-colors inline-flex items-center gap-1.5 ${
                  isActive('/my-requests') || pathname.startsWith('/requests')
                    ? 'text-[#0F3A60] bg-[var(--brand-primary-soft)] dark:text-[#60A5FA] font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>{t('My requests', 'আমার আবেদন')}</span>
                <NavLinkIndicator />
              </Link>
            )}

            {canApprove && !hasAdminAccess && (
              <Link
                href="/approvals"
                className={`px-2.5 py-1 rounded-lg text-[13px] font-medium transition-colors inline-flex items-center gap-1.5 ${
                  isActive('/approvals')
                    ? 'text-[#0F3A60] bg-[var(--brand-primary-soft)] dark:text-[#60A5FA] font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>{t('Approvals', 'অনুমোদন')}</span>
                <NavLinkIndicator />
              </Link>
            )}

            <Link
              href="/help"
              className={`px-2.5 py-1 rounded-lg text-[13px] font-medium transition-colors inline-flex items-center gap-1.5 ${
                isActive('/help')
                  ? 'text-[#0F3A60] bg-[var(--brand-primary-soft)] dark:text-[#60A5FA] font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{t('Help', 'সহায়তা')}</span>
              <NavLinkIndicator />
            </Link>

            {hasAdminAccess && (
              <Link
                href="/admin"
                className={`ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[13px] font-medium border transition-colors ${
                  pathname.startsWith('/admin')
                    ? 'bg-[#0F3A60] dark:bg-[#1E5F9A] text-white border-transparent'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{t('Workspace', 'ওয়ার্কস্পেস')}</span>
                <NavLinkIndicator />
              </Link>
            )}
          </nav>

          {/* Right Controls */}
          <div className="hidden md:flex items-center space-x-2">
            <LanguageToggle />
            <ThemeToggle />
            {isLoaded ? (
              user ? (
                <div className="flex items-center space-x-2 pl-1">
                  <Link
                    href="/notifications"
                    className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    title="Notifications"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" strokeWidth={1.75} />
                    {badgeCount && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0F3A60] dark:bg-[#1E5F9A] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                        {badgeCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/profile"
                    className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors"
                  >
                    <User className="w-3.5 h-3.5 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} />
                    <span className="max-w-[120px] truncate">
                      {user.fullName || user.email?.split('@')[0]}
                    </span>
                    <NavLinkIndicator />
                  </Link>
                  <Button variant="ghost" size="sm" onClick={handleSignOut}>
                    <LogOut className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} />
                    {t('Sign out', 'সাইন আউট')}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center space-x-2 pl-1">
                  <Link
                    href="/login"
                    className="px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    {t('Sign in', 'লগ ইন')}
                  </Link>
                  <Link href="/signup">
                    <Button variant="primary" size="sm">
                      {t('Create account', 'অ্যাকাউন্ট খুলুন')}
                    </Button>
                  </Link>
                </div>
              )
            ) : (
              <div className="h-8 w-24 bg-slate-100 dark:bg-slate-800 rounded-lg" />
            )}
          </div>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center space-x-1.5">
            <LanguageToggle />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer (overflow actions & workspace links) */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 space-y-2">
          <Link
            href="/help"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <HelpCircle className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
            <span>{t('Help & policy', 'সহায়তা ও নীতিমালা')}</span>
          </Link>

          {user && (
            <Link
              href="/notifications"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
                <span>{t('Notifications', 'বিজ্ঞপ্তি')}</span>
              </span>
              {badgeCount && (
                <span className="px-2 py-0.5 rounded-full bg-[#0F3A60] text-white text-xs font-semibold tabular-nums">
                  {badgeCount}
                </span>
              )}
            </Link>
          )}

          {canApprove && !hasAdminAccess && (
            <Link
              href="/approvals"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {t('Approvals queue', 'অনুমোদন তালিকা')}
            </Link>
          )}

          {hasAdminAccess && (
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-white bg-[#0F3A60] dark:bg-[#1E5F9A]"
            >
              <span>{t('Admin workspace', 'অ্যাডমিন ওয়ার্কস্পেস')}</span>
              <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
            </Link>
          )}

          <div className="pt-2 border-t border-[var(--border)]">
            {user ? (
              <Button variant="outline" size="sm" onClick={handleSignOut} className="w-full">
                <LogOut className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
                {t('Sign out', 'সাইন আউট')}
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" size="sm" className="w-full">
                    {t('Sign in', 'লগ ইন')}
                  </Button>
                </Link>
                <Link href="/signup" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" size="sm" className="w-full">
                    {t('Create account', 'অ্যাকাউন্ট খুলুন')}
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
