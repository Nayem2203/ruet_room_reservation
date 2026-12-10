'use client'

import React from 'react'
import { useLocale } from './LocaleProvider'

export function LanguageToggle({ className = '' }: { className?: string }) {
  const { locale, setLocale } = useLocale()

  return (
    <div
      role="group"
      aria-label="Language selector"
      className={`inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-0.5 text-xs font-medium ${className}`}
    >
      <button
        type="button"
        onClick={() => setLocale('en')}
        aria-pressed={locale === 'en'}
        className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
          locale === 'en'
            ? 'bg-white dark:bg-slate-900 text-[#0F3A60] dark:text-slate-100 shadow-xs font-semibold'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale('bn')}
        aria-pressed={locale === 'bn'}
        className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
          locale === 'bn'
            ? 'bg-white dark:bg-slate-900 text-[#0F3A60] dark:text-slate-100 shadow-xs font-semibold'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
        }`}
      >
        বাং
      </button>
    </div>
  )
}
