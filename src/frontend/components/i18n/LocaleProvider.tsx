'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'

export type AppLocale = 'en' | 'bn'

interface LocaleContextValue {
  locale: AppLocale
  setLocale: (next: AppLocale) => void
  t: (en: string, bn: string) => string
}

const STORAGE_KEY = 'ruet_locale_preference'

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: (en) => en,
})

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>('en')

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (stored === 'en' || stored === 'bn') {
          setLocaleState(stored)
          document.documentElement.lang = stored
        }
      } catch {
        // Ignore storage errors
      }
    }, 0)
    return () => window.clearTimeout(id)
  }, [])

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next
    }
  }, [])

  const t = useCallback(
    (en: string, bn: string) => (locale === 'bn' ? bn : en),
    [locale]
  )

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale() {
  return useContext(LocaleContext)
}
