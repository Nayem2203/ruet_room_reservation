'use client'

import React, { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { apiFetch } from '@/frontend/services/api-client'
import { AlertCircle, ArrowRight, CheckCircle2, Lock } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Input } from '@/frontend/components/ui/input'

function ResetPasswordContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token') || ''

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState<string | null>(null)

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)

    if (!token) {
      setStatus('error')
      setMessage('Missing password reset token. Please request a new reset link.')
      return
    }
    if (password.length < 8) {
      setStatus('error')
      setMessage('New password must be at least 8 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setStatus('error')
      setMessage('Passwords do not match.')
      return
    }

    setStatus('loading')

    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      })

      setStatus('success')
      setMessage('Your password has been reset successfully! Redirecting to login...')
      setTimeout(() => {
        router.push('/login')
      }, 1800)
    } catch (err: unknown) {
      setStatus('error')
      setMessage(err instanceof Error ? err.message : 'Failed to update password.')
    }
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-[#0F3A60] dark:bg-[#1E5F9A] text-white mb-4">
            <Lock className="w-6 h-6" strokeWidth={1.75} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Set new password
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Choose a strong password for your RUET account
          </p>
        </div>

        <div className="surface-card p-6 sm:p-8">
          {status === 'success' ? (
            <div className="text-center space-y-3">
              <div className="inline-flex p-3 rounded-full bg-emerald-100 text-emerald-600 mb-2">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                {message}
              </p>
            </div>
          ) : (
            <form onSubmit={handleUpdate} className="space-y-4">
              {status === 'error' && (
                <div className="p-3.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{message}</span>
                </div>
              )}

              <Input
                label="New Password"
                type="password"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <Input
                label="Confirm New Password"
                type="password"
                placeholder="••••••••"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={status === 'loading'}
                className="w-full mt-2"
              >
                Update Password <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>

              <div className="text-center pt-2">
                <Link href="/login" className="text-xs text-slate-500 hover:underline">
                  Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh] flex items-center justify-center text-sm text-slate-500">Loading...</div>}>
      <ResetPasswordContent />
    </Suspense>
  )
}
