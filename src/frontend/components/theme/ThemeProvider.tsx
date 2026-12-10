'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'

interface ThemeContextValue {
  theme: ThemePreference
  resolvedTheme: 'light' | 'dark'
  setTheme: (theme: ThemePreference) => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'system',
  resolvedTheme: 'light',
  setTheme: () => {},
})

const STORAGE_KEY = 'ruet_theme_preference'

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>('system')
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light')

  useEffect(() => {
    const syncTheme = () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY) as ThemePreference | null
        const activeTheme: ThemePreference =
          saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system'
        const resolved = activeTheme === 'system' ? getSystemTheme() : activeTheme
        setThemeState(activeTheme)
        setResolvedTheme(resolved)
        document.documentElement.classList.toggle('dark', resolved === 'dark')
      } catch {}
    }

    const timer = window.setTimeout(syncTheme, 0)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const apply = () => {
      const resolved = theme === 'system' ? getSystemTheme() : theme
      setResolvedTheme(resolved)
      const root = document.documentElement
      if (resolved === 'dark') {
        root.classList.add('dark')
      } else {
        root.classList.remove('dark')
      }
    }

    const timer = window.setTimeout(apply, 0)

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = () => {
      if (theme === 'system') apply()
    }
    media.addEventListener('change', listener)
    return () => {
      window.clearTimeout(timer)
      media.removeEventListener('change', listener)
    }
  }, [theme])

  const setTheme = (next: ThemePreference) => {
    setThemeState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {}
  }

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
