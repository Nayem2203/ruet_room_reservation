'use client'

import React, { useSyncExternalStore } from 'react'
import { Moon, Sun, Monitor } from 'lucide-react'
import { useTheme, type ThemePreference } from './ThemeProvider'

const emptySubscribe = () => () => {}

const NEXT_THEME: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
}

const LABELS: Record<ThemePreference, string> = {
  system: 'Theme: System',
  light: 'Theme: Light',
  dark: 'Theme: Dark',
}

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  const displayTheme: ThemePreference = mounted ? theme : 'system'
  const displayResolved = mounted ? resolvedTheme : 'light'

  const Icon =
    displayTheme === 'system'
      ? Monitor
      : displayResolved === 'dark'
      ? Moon
      : Sun

  return (
    <button
      type="button"
      onClick={() => setTheme(NEXT_THEME[displayTheme])}
      aria-label={`${LABELS[displayTheme]}. Click to switch theme.`}
      title={LABELS[displayTheme]}
      className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
    >
      <Icon className="w-4 h-4" strokeWidth={1.75} />
    </button>
  )
}
