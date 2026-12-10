import React from 'react'
import Link from 'next/link'
import { Clock } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'

export default function SessionExpiredPage() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12 bg-[var(--background)]">
      <div className="surface-card max-w-md w-full p-8 border-[var(--warning-border)] text-center">
        <div className="w-12 h-12 rounded-lg bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] flex items-center justify-center mx-auto mb-4">
          <Clock className="w-6 h-6" strokeWidth={1.75} />
        </div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Session expired</h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
          Your session has expired or you have been signed out. Please sign in again to continue.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/login">
            <Button variant="primary" size="md" className="w-full sm:w-auto">Sign In Again</Button>
          </Link>
          <Link href="/">
            <Button variant="outline" size="md" className="w-full sm:w-auto">Campus Home</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
