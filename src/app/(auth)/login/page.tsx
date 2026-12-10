'use client'

import React, { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { apiFetch, ApiClientError, clearApiCache } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import { Building2, AlertCircle, ArrowRight } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Input } from '@/frontend/components/ui/input'

function LoginFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextParam = searchParams.get('next')
  const urlError = searchParams.get('error')
  const { refresh } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(urlError)
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNeedsConfirm(false)
    setLoading(true)

    const cleanEmail = email.trim().toLowerCase()

    try {
      const result = await apiFetch<{ redirectTo?: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      })

      clearApiCache()
      await refresh()
      const destination =
        nextParam && nextParam.startsWith('/') ? nextParam : result.redirectTo || '/profile'
      router.push(destination)
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.code === 'EMAIL_NOT_CONFIRMED') {
        setNeedsConfirm(true)
      }
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-[var(--background)]">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-[#0F3A60] dark:bg-[#1E5F9A] text-white mb-4">
            <Building2 className="w-6 h-6" strokeWidth={1.75} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Sign in to RUET Room Portal
          </h1>
        </div>

        <div className="surface-card p-6 sm:p-8">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 space-y-2 text-red-700 dark:text-red-300 text-xs font-medium">
              <div className="flex items-start space-x-3">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                <span>{error}</span>
              </div>
              {needsConfirm && email && (
                <div className="pl-7">
                  <Link
                    href={`/confirm-pending?email=${encodeURIComponent(email.trim().toLowerCase())}`}
                    className="underline font-bold text-red-800 dark:text-red-200"
                  >
                    Resend confirmation email →
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              label="University Email Address"
              type="email"
              placeholder="student@ruet.ac.bd"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />

            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase">
                  Password
                </span>
                <Link
                  href="/forgot-password"
                  className="text-xs text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                type="password"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              className="w-full mt-2"
            >
              Sign In <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500">
            Don&apos;t have an account yet?{' '}
            <Link href="/signup" className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline">
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[85vh] flex items-center justify-center text-sm text-slate-500">Loading...</div>}>
      <LoginFormContent />
    </Suspense>
  )
}
