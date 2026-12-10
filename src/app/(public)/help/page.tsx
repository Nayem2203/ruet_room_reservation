'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { HelpCircle, ChevronDown, Clock, ArrowLeft, BookOpen } from 'lucide-react'
import { StatusBadge, REQUEST_STATUS_SPECS } from '@/frontend/components/ui/StatusBadge'
import { Button } from '@/frontend/components/ui/button'

const FAQS = [
  {
    q: 'Does submitting a booking request immediately reserve the room?',
    a: 'No. Submitting a request enters it into your department or facility approval workflow. A room is only confirmed when every required approval stage is completed and the request status shows Confirmed.',
  },
  {
    q: 'What timezone are room schedules and slot times displayed in?',
    a: 'All booking windows, approval timestamps, and daily availability timelines operate in Bangladesh Standard Time (BST, UTC+6) at Asia/Dhaka.',
  },
  {
    q: 'Can I book a room on behalf of a student club or society?',
    a: 'Yes. Select "Club or organization" on the booking form. You must belong to a verified organization and hold booking permission granted by an organization officer.',
  },
  {
    q: 'What should I do if my request is marked "Returned for edits"?',
    a: 'Open the request detail page to view the reviewer note, update the requested time or justification, and resubmit it without losing your application history.',
  },
  {
    q: 'How do I download the official reservation slip?',
    a: 'Once a request status reaches Confirmed, open the request detail page and click "View Official Document" to open or print the signed PDF-ready authorization slip.',
  },
]

export default function HelpPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const statuses = Object.values(REQUEST_STATUS_SPECS)

  return (
    <div className="min-h-[calc(100vh-8rem)] bg-[var(--background)] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <Link
            href="/"
            className="inline-flex items-center text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-4"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
            Back to portal home
          </Link>

          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#0F3A60] dark:bg-[#1E5F9A] text-white flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
                Booking help &amp; campus policy
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Approval rules, status definitions, and timezone guidelines for RUET room reservations.
              </p>
            </div>
          </div>
        </div>

        {/* BST Timezone Notice */}
        <div className="surface-card p-4 flex items-start gap-3 bg-[var(--info-bg)]/60 border-[var(--info-border)]">
          <Clock className="w-5 h-5 text-[var(--info)] shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="text-sm">
            <p className="font-semibold text-slate-900 dark:text-white">
              Campus standard time: BST (UTC+6)
            </p>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5 text-xs leading-relaxed">
              Every time picker, conflict check, and approval slip follows Asia/Dhaka campus time. If you access the portal from outside Bangladesh, enter event hours in local campus BST.
            </p>
          </div>
        </div>

        {/* Status Reference Table */}
        <section className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Request status reference
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-xs font-medium text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-5">Status badge</th>
                  <th className="py-2.5 px-5">Meaning &amp; next step</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {statuses.map((spec) => (
                  <tr key={spec.key}>
                    <td className="py-3 px-5 whitespace-nowrap">
                      <StatusBadge status={spec.key} />
                    </td>
                    <td className="py-3 px-5 text-slate-600 dark:text-slate-300 text-xs sm:text-sm">
                      {spec.explanation}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Frequently asked questions
          </h2>
          <div className="surface-card divide-y divide-[var(--border)] overflow-hidden">
            {FAQS.map((item, idx) => {
              const isOpen = openIndex === idx
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      strokeWidth={1.75}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        <div className="surface-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Ready to find an available venue?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Browse auditoriums, seminar halls, and labs with live schedule availability.
            </p>
          </div>
          <Link href="/rooms">
            <Button variant="primary" size="md">
              Browse campus rooms
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
