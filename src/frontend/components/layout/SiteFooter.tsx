'use client'

import React from 'react'
import Link from 'next/link'
import { useLocale } from '@/frontend/components/i18n/LocaleProvider'
import { LanguageToggle } from '@/frontend/components/i18n/LanguageToggle'

export function SiteFooter() {
  const { t } = useLocale()

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 px-4 text-xs text-slate-600 dark:text-slate-400 pb-24 md:pb-6">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-center sm:text-left">
          <p className="font-medium text-slate-700 dark:text-slate-300">
            {t(
              'Rajshahi University of Engineering & Technology (RUET)',
              'রাজশাহী প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (রুয়েট)'
            )}
          </p>
          <p className="mt-0.5 text-slate-500 dark:text-slate-400">
            {t(
              'Kazla, Rajshahi-6204 · Directorate of Students Welfare (DSW) · All campus times in BST (UTC+6)',
              'কাজলা, রাজশাহী-৬২০৪ · ছাত্র কল্যাণ দপ্তর (ডিএসডব্লিউ) · সকল সময় বিএসটি (UTC+6) অনুযায়ী'
            )}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <Link
            href="/rooms"
            className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
          >
            {t('Rooms', 'কক্ষসমূহ')}
          </Link>
          <Link
            href="/organizations"
            className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
          >
            {t('Clubs', 'ক্লাব')}
          </Link>
          <Link
            href="/help"
            className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors font-medium"
          >
            {t('Help & Policy', 'সহায়তা ও নীতিমালা')}
          </Link>
          <LanguageToggle />
        </div>
      </div>
    </footer>
  )
}
