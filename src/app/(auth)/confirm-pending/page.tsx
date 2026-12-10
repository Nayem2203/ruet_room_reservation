'use client'

import React, { useState, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Mail, CheckCircle, RefreshCw, ArrowLeft, ExternalLink } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { apiFetch } from '@/frontend/services/api-client'

function ConfirmPendingContent() {
  const searchParams = useSearchParams()
  const email = searchParams.get('email') || ''
  const initialDevUrl = searchParams.get('devUrl')
  const urlError = searchParams.get('error')

  const [devUrl, setDevUrl] = useState<string | null>(initialDevUrl)
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState<string | null>(urlError)
  const [cooldown, setCooldown] = useState(0)

  const handleResend = async () => {
    if (cooldown > 0 || resending || !email) return
    setResending(true)
    setResendMessage(null)

    try {
      const res = await apiFetch<{ message: string; devVerificationUrl?: string }>(
        '/api/auth/resend-confirmation',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        }
      )

      setResendMessage(res.message || 'Verification email has been resent!')
      if (res.devVerificationUrl) setDevUrl(res.devVerificationUrl)

      setCooldown(60)
      const interval = setInterval(() => {
        setCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(interval)
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } catch (err: unknown) {
      setResendMessage(err instanceof Error ? err.message : 'Failed to resend email.')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="w-full max-w-md text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-[var(--brand-primary-soft)] text-[#0F3A60] dark:text-[#60A5FA] mb-5">
        <Mail className="w-6 h-6" strokeWidth={1.75} />
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
        Verify your university email
      </h1>

      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
        We have sent a verification link to:
      </p>
      <p className="mt-1 font-semibold text-sm text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 py-1.5 px-3 rounded-lg inline-block">
        {email || 'your email address'}
      </p>

      <div className="mt-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-left text-xs text-slate-600 dark:text-slate-400 space-y-2">
        <div className="flex items-start space-x-2">
          <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
          <span>Click the link in the email to activate your account.</span>
        </div>
        <div className="flex items-start space-x-2">
          <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
          <span>Once confirmed, you can sign in and submit room booking requests.</span>
        </div>
      </div>

      {devUrl && (
        <div className="mt-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-left text-amber-900 dark:text-amber-200 space-y-2">
          <p className="font-bold">Local Development Mode (SMTP not configured):</p>
          <a
            href={devUrl}
            className="inline-flex items-center font-bold underline text-[#1D4ED8] dark:text-[#60A5FA]"
          >
            Click here to confirm your email <ExternalLink className="w-3.5 h-3.5 ml-1" />
          </a>
        </div>
      )}

      {resendMessage && (
        <p className="mt-4 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          {resendMessage}
        </p>
      )}

      <div className="mt-6 flex flex-col space-y-3">
        <Button
          variant="outline"
          size="md"
          onClick={handleResend}
          disabled={cooldown > 0 || resending || !email}
          isLoading={resending}
          className="w-full"
        >
          <RefreshCw className="w-3.5 h-3.5 mr-2" />
          {cooldown > 0 ? `Resend email in ${cooldown}s` : 'Resend Verification Email'}
        </Button>

        <Link href="/login">
          <Button variant="ghost" size="sm" className="w-full text-xs">
            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Back to Sign In
          </Button>
        </Link>
      </div>
    </div>
  )
}

export default function ConfirmPendingPage() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <Suspense fallback={<div className="text-center text-sm text-slate-500">Loading...</div>}>
        <ConfirmPendingContent />
      </Suspense>
    </div>
  )
}
