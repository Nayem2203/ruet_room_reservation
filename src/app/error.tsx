'use client'

import React from 'react'
import Link from 'next/link'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="min-h-[calc(100vh-10rem)] bg-[var(--background)] flex items-center justify-center p-4">
      <div className="surface-card max-w-md w-full p-8 text-center">
        <div className="w-12 h-12 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6" strokeWidth={1.75} />
        </div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Something went wrong
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
          An unexpected error interrupted this page. You can retry the request or return to the portal home.
        </p>
        {error?.digest && (
          <p className="mt-3 font-mono-code text-xs text-slate-500 dark:text-slate-400">
            Reference: {error.digest}
          </p>
        )}
        <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
          <Button variant="primary" size="md" onClick={reset} className="w-full sm:w-auto">
            <RotateCcw className="w-4 h-4 mr-1.5" strokeWidth={1.75} />
            Retry
          </Button>
          <Link href="/">
            <Button variant="outline" size="md" className="w-full sm:w-auto">
              Return home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
