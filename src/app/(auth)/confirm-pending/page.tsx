'use client'

import React, { useState, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Mail, CheckCircle, RefreshCw, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'

function ConfirmPendingContent() {
  const searchParams = useSearchParams()
  const email = searchParams.get('email') || 'your email address'
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)

  const handleResend = async () => {
    if (cooldown > 0 || resending) return
    setResending(true)
    setResendMessage(null)

    try {
      const supabase = createClient()
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (error) {
        setResendMessage(`Error: ${error.message}`)
      } else {
        setResendMessage('Verification email has been resent successfully!')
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
      }
    } catch {
      setResendMessage('Failed to resend email. Please try again.')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="w-full max-w-md text-center">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-blue-100 dark:bg-blue-950 text-[#1D4ED8] dark:text-[#60A5FA] mb-6 shadow-inner">
        <Mail className="w-8 h-8" />
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        Verify Your University Email
      </h1>

      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
        We have sent a verification link to:
      </p>
      <p className="mt-1 font-semibold text-sm text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 py-1.5 px-3 rounded-lg inline-block">
        {email}
      </p>

      <div className="mt-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-left text-xs text-slate-600 dark:text-slate-400 space-y-2">
        <div className="flex items-start space-x-2">
          <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
          <span>Click the link in the email to activate your account.</span>
        </div>
        <div className="flex items-start space-x-2">
          <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
          <span>Once verified, you can sign in and start submitting room applications.</span>
        </div>
      </div>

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
          disabled={cooldown > 0 || resending}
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
