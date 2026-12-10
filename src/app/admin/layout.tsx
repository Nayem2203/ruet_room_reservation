'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/frontend/hooks/use-auth'
import {
  getAccessibleAdminNav,
  getRoleScopeSummary,
  SECURITY_OFFICE_UNIT_ID,
} from '@/frontend/dashboards/role-navigation'
import {
  ShieldCheck,
  ArrowLeft,
  ShieldAlert,
  Menu,
  X,
} from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { NavLinkIndicator } from '@/frontend/components/layout/NavLinkIndicator'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const {
    user,
    roles,
    scopedUnitIds,
    isLoaded,
    isSuperAdmin,
    canManage,
    canViewReports,
    canReviewOrgs,
    hasAdminAccess,
  } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const isAuditor = roles.includes('auditor')
  const isSecurityOfficeOnly =
    !isSuperAdmin &&
    !isAuditor &&
    scopedUnitIds.length > 0 &&
    scopedUnitIds.every((id) => id === SECURITY_OFFICE_UNIT_ID)

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex">
        <aside className="w-60 border-r border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 hidden md:block">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-lg" />
          <div className="space-y-2 pt-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-9 bg-slate-100 dark:bg-slate-800 rounded-lg" />
            ))}
          </div>
        </aside>
        <div className="flex-1 p-8">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-lg w-1/3 mb-6" />
          <div className="h-56 bg-slate-100 dark:bg-slate-800 rounded-lg" />
        </div>
      </div>
    )
  }

  if (!hasAdminAccess) {
    return (
      <div className="min-h-[calc(100vh-8rem)] bg-[var(--background)] flex items-center justify-center p-4">
        <div className="surface-card max-w-md w-full p-8 text-center">
          <div className="w-12 h-12 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" strokeWidth={1.75} />
          </div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Admin access restricted
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            This workspace is restricted to authorized RUET department admins, facility admins, auditors, and super administrators.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
            <Link href="/login">
              <Button variant="primary" size="md" className="w-full sm:w-auto">
                Sign in with admin account
              </Button>
            </Link>
            <Link href="/">
              <Button variant="outline" size="md" className="w-full sm:w-auto">
                Return to portal
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const dashboardFlags = {
    isSuperAdmin,
    isAuditor,
    canManage,
    canViewReports,
    canReviewOrgs,
    scopedUnitCount: scopedUnitIds.length,
    isSecurityOfficeOnly,
  }
  const accessibleItems = getAccessibleAdminNav(dashboardFlags)

  const isActiveHref = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname.startsWith(href)

  const currentItem = accessibleItems.find((i) => isActiveHref(i.href)) || { name: 'Overview' }
  const scopeLabel = getRoleScopeSummary(dashboardFlags)

  return (
    <div className="min-h-screen bg-[var(--background)] flex flex-col">
      {/* Persistent Top Scope Strip */}
      <div className="bg-[var(--brand-primary-soft)] dark:bg-slate-900 border-b border-[var(--border)] px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[#0F3A60] dark:text-[#60A5FA] font-medium">
          <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Active admin scope: {scopeLabel}</span>
        </div>
        <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
          <span className="hidden sm:inline">{user?.fullName || user?.email}</span>
          <Link
            href="/"
            className="font-medium text-[#0F3A60] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Exit to portal</span>
          </Link>
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row">
        {/* Mobile Sidebar Toggle Bar */}
        <div className="md:hidden flex items-center justify-between px-4 py-2.5 bg-[var(--surface)] border-b border-[var(--border)]">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium text-slate-700 dark:text-slate-200"
            aria-label="Toggle workspace navigation"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            <span>{currentItem.name}</span>
          </button>
          <span className="text-xs text-slate-500">Workspace</span>
        </div>

        {/* Institutional Sidebar */}
        <aside
          className={`${
            sidebarOpen ? 'block' : 'hidden'
          } md:block w-full md:w-60 bg-[var(--surface)] border-r border-[var(--border)] shrink-0 z-30`}
        >
          <div className="h-full flex flex-col justify-between p-4">
            <div className="space-y-1">
              <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Workspace
              </div>
              <nav aria-label="Admin navigation" className="space-y-1">
                {accessibleItems.map((item) => {
                  const active = isActiveHref(item.href)
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center justify-between px-3 min-h-[36px] rounded-lg text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-[#0F3A60] dark:bg-[#1E5F9A] text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-white' : 'text-slate-400'
                          }`}
                          strokeWidth={1.75}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <NavLinkIndicator />
                    </Link>
                  )
                })}
              </nav>
            </div>

            <div className="pt-4 mt-6 border-t border-[var(--border)] text-[11px] text-slate-500 dark:text-slate-400 px-3">
              RUET Room Portal · Governance
            </div>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="hidden md:flex h-12 border-b border-[var(--border)] bg-[var(--surface)] px-6 items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-500">
              <span>Portal</span>
              <span>/</span>
              <span>Workspace</span>
              <span>/</span>
              <span className="font-semibold text-slate-900 dark:text-white">{currentItem.name}</span>
            </div>
            <span className="text-slate-500 tabular-nums">Campus timezone: BST (UTC+6)</span>
          </div>

          <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">{children}</div>
        </div>
      </div>
    </div>
  )
}
