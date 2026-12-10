'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { apiFetch } from '@/frontend/services/api-client'
import { Building2, ArrowLeft, AlertCircle, CheckCircle2, ExternalLink } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Input } from '@/frontend/components/ui/input'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('loading')
    setMessage(null)

    try {
      const res = await apiFetch<{ message: string; devResetUrl?: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim().toLowerCase() }),
        }
      )

      setStatus('success')
      setMessage(res.message)
      if (res.devResetUrl) setDevResetUrl(res.devResetUrl)
    } catch (err: unknown) {
      setStatus('error')
      setMessage(err instanceof Error ? err.message : 'Failed to send reset link.')
    }
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-[#0F3A60] dark:bg-[#1E5F9A] text-white mb-4">
            <Building2 className="w-6 h-6" strokeWidth={1.75} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Reset password
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Enter your university email to receive password recovery instructions
          </p>
        </div>

        <div className="surface-card p-6 sm:p-8">
          {status === 'success' ? (
            <div className="text-center space-y-4">
              <div className="inline-flex p-3 rounded-full bg-emerald-100 text-emerald-600 mb-2">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 font-medium">
                {message}
              </p>
              {devResetUrl && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-xs">
                  <a href={devResetUrl} className="inline-flex items-center font-bold underline text-[#1D4ED8]">
                    Open Dev Reset Link <ExternalLink className="w-3.5 h-3.5 ml-1" />
                  </a>
                </div>
              )}
              <Link href="/login" className="inline-block mt-4">
                <Button variant="primary" size="md">
                  Return to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {status === 'error' && (
                <div className="p-3.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{message}</span>
                </div>
              )}

              <Input
                label="Registered University Email"
                type="email"
                placeholder="student@ruet.ac.bd"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={status === 'loading'}
                className="w-full mt-2"
              >
                Send Recovery Link
              </Button>

              <div className="text-center pt-4">
                <Link href="/login" className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center">
                  <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
