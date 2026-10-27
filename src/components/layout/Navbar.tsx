'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Building2, User, LogOut, Shield, Menu, X, Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'

export const Navbar: React.FC = () => {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState<{ id: string; email?: string; fullName?: string } | null>(null)
  const [userRoles, setUserRoles] = useState<string[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = createClient()

    const fetchUnread = (userId: string) => {
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_user_id', userId)
        .is('read_at', null)
        .then(({ count }) => {
          setUnreadCount(count ?? 0)
        })
    }

    const fetchRoles = (userId: string) => {
      supabase
        .from('role_assignments')
        .select('role_key')
        .eq('user_id', userId)
        .is('revoked_at', null)
        .then(({ data }) => {
          setUserRoles((data ?? []).map((r: { role_key: string }) => r.role_key))
        })
    }

    // Fetch initial user
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUser({
          id: user.id,
          email: user.email,
          fullName: user.user_metadata?.full_name,
        })
        fetchUnread(user.id)
        fetchRoles(user.id)
      } else {
        setUser(null)
        setUserRoles([])
        setUnreadCount(0)
      }
      setLoading(false)
    })

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email,
          fullName: session.user.user_metadata?.full_name,
        })
        fetchUnread(session.user.id)
        fetchRoles(session.user.id)
      } else {
        setUser(null)
        setUserRoles([])
        setUnreadCount(0)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [pathname])


  const handleSignOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    setUser(null)
    router.push('/login')
    router.refresh()
  }

  const isActive = (path: string) => pathname === path

  const canApprove = userRoles.some((r) => ['approver', 'department_admin', 'facility_admin', 'super_admin'].includes(r))
  const canManage = userRoles.some((r) => ['department_admin', 'facility_admin', 'super_admin'].includes(r))
  const canViewReports = userRoles.some((r) => ['super_admin', 'auditor', 'department_admin', 'facility_admin'].includes(r))
  const canReviewOrgs = userRoles.some((r) => ['super_admin', 'facility_admin'].includes(r))

  return (
    <header className="sticky top-0 z-50 w-full glass-panel border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#1D4ED8] to-[#0F766E] flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-white flex items-center">
                RUET <span className="text-[#1D4ED8] dark:text-[#60A5FA] ml-1">Rooms</span>
              </span>
              <p className="text-[10px] text-slate-500 font-medium tracking-wider uppercase">
                Reservation & Facilities
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-2">
            <Link
              href="/rooms"
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                pathname.startsWith('/rooms') ? 'text-[#1D4ED8] bg-blue-50 dark:bg-blue-950/40 dark:text-blue-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Rooms
            </Link>
            <Link
              href="/organizations"
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                isActive('/organizations') ? 'text-[#1D4ED8] bg-blue-50 dark:bg-blue-950/40 dark:text-blue-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Clubs & Orgs
            </Link>
            {user && (
              <>
                <Link
                  href="/my-requests"
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive('/my-requests') ? 'text-[#1D4ED8] bg-blue-50 dark:bg-blue-950/40 dark:text-blue-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  My Bookings
                </Link>
                {canApprove && (
                  <Link
                    href="/approvals"
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/approvals') ? 'text-[#1D4ED8] bg-blue-50 dark:bg-blue-950/40 dark:text-blue-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Approvals
                  </Link>
                )}
                {canManage && (
                  <Link
                    href="/admin/rooms"
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/admin/rooms') ? 'text-[#1D4ED8] bg-blue-50 dark:bg-blue-950/40 dark:text-blue-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Manage
                  </Link>
                )}
                {canViewReports && (
                  <Link
                    href="/admin/reports"
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/admin/reports') ? 'text-[#1D4ED8] bg-blue-50 dark:bg-blue-950/40 dark:text-blue-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Reports
                  </Link>
                )}
                {canReviewOrgs && (
                  <Link
                    href="/admin/organizations/review"
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center ${
                      isActive('/admin/organizations/review') ? 'text-[#0F766E] bg-teal-50 dark:bg-teal-950/40 dark:text-teal-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5 mr-1" />
                    Reviewer
                  </Link>
                )}
              </>
            )}
          </nav>

          {/* User & Auth Action Controls */}
          <div className="hidden md:flex items-center space-x-3">
            {!loading && (
              <>
                {user ? (
                  <div className="flex items-center space-x-2">
                    <Link
                      href="/notifications"
                      className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Notifications"
                    >
                      <Bell className="w-4 h-4" />
                      {unreadCount > 0 && (
                        <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-[#1D4ED8] ring-2 ring-white dark:ring-slate-900 animate-pulse" />
                      )}
                    </Link>
                    <Link
                      href="/profile"
                      className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                    >
                      <User className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                      <span className="max-w-[120px] truncate">{user.fullName || user.email?.split('@')[0]}</span>
                    </Link>
                    <Button variant="outline" size="sm" onClick={handleSignOut} className="text-xs">
                      <LogOut className="w-3.5 h-3.5 mr-1" />
                      Sign Out
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    <Link href="/login">
                      <Button variant="ghost" size="sm">
                        Log In
                      </Button>
                    </Link>
                    <Link href="/signup">
                      <Button variant="primary" size="sm">
                        Create Account
                      </Button>
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex md:hidden items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white focus:outline-none"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pt-3 pb-6 space-y-3">
          <Link
            href="/rooms"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Rooms
          </Link>
          <Link
            href="/organizations"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Clubs & Organizations
          </Link>
          {user && (
            <>
              <Link
                href="/my-requests"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-md text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                My Bookings
              </Link>
              {canApprove && (
                <Link
                  href="/approvals"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-md text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Approvals
                </Link>
              )}
              {canManage && (
                <Link
                  href="/admin/rooms"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-md text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Manage rooms
                </Link>
              )}
              {canViewReports && (
                <Link
                  href="/admin/reports"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-md text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Operational Reports
                </Link>
              )}
              {canReviewOrgs && (
                <Link
                  href="/admin/organizations/review"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-md text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Reviewer Dashboard
                </Link>
              )}
              <Link
                href="/notifications"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-md text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between"
              >
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#1D4ED8] text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            </>
          )}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            {user ? (
              <div className="space-y-2">
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-md text-sm font-medium text-[#1D4ED8]"
                >
                  My Profile ({user.email})
                </Link>
                <Button variant="danger" size="sm" onClick={handleSignOut} className="w-full">
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="flex flex-col space-y-2">
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" size="md" className="w-full">
                    Log In
                  </Button>
                </Link>
                <Link href="/signup" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" size="md" className="w-full">
                    Create Account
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
