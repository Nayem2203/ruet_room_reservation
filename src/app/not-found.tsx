import Link from 'next/link'
import { FileQuestion } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'

export default function NotFound() {
  return (
    <div className="min-h-[calc(100vh-10rem)] bg-[var(--background)] flex items-center justify-center p-4">
      <div className="surface-card max-w-md w-full p-8 text-center">
        <div className="w-12 h-12 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] text-[#0F3A60] dark:text-[#60A5FA] flex items-center justify-center mx-auto mb-4">
          <FileQuestion className="w-6 h-6" strokeWidth={1.75} />
        </div>
        <p className="font-mono-code text-xs font-semibold text-slate-500 dark:text-slate-400">
          HTTP 404
        </p>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white mt-1">
          Page not found
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
          The room, request, or page you requested could not be located in the RUET portal.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
          <Link href="/">
            <Button variant="primary" size="md" className="w-full sm:w-auto">
              Return home
            </Button>
          </Link>
          <Link href="/rooms">
            <Button variant="outline" size="md" className="w-full sm:w-auto">
              Browse rooms
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
