'use client'

import { useEffect, useState } from 'react'
import {
  AuthSnapshot,
  getMemoryAuthSnapshot,
  getCachedAuthSnapshot,
  subscribeAuthSnapshot,
  fetchAuthSnapshot,
  invalidateAuthCache,
  signOutClient,
} from './auth-store'

export function useAuth() {
  const [snapshot, setSnapshot] = useState<AuthSnapshot>(() => getMemoryAuthSnapshot())

  useEffect(() => {
    const unsubscribe = subscribeAuthSnapshot((updated) => {
      setSnapshot(updated)
    })

    const cached = getCachedAuthSnapshot()
    if (cached.isLoaded) {
      const t = window.setTimeout(() => setSnapshot(cached), 0)
      return () => {
        window.clearTimeout(t)
        unsubscribe()
      }
    }

    void fetchAuthSnapshot()
    return unsubscribe
  }, [])

  return {
    ...snapshot,
    refresh: () => fetchAuthSnapshot(true),
    invalidate: invalidateAuthCache,
    signOut: signOutClient,
  }
}
