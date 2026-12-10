import React from 'react'
import Link from 'next/link'
import { ShieldAlert } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'

export default function AccessDeniedPage() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12 bg-[var(--background)]">
      <div className="surface-card max-w-md w-full p-8 border-[var(--danger-border)] text-center">
        <div className="w-12 h-12 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" strokeWidth={1.75} />
        </div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Access denied</h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
          You do not have the required administrative role or organization scope to view this resource.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/rooms">
            <Button variant="primary" size="md" className="w-full sm:w-auto">Browse Rooms</Button>
          </Link>
          <Link href="/profile">
            <Button variant="outline" size="md" className="w-full sm:w-auto">My Profile</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
