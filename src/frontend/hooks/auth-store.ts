import { apiFetch, clearApiCache } from '@/frontend/services/api-client'

export interface AuthSnapshot {
  user: {
    id: string
    email: string
    fullName: string
    emailVerified: boolean
    institutionalStatus: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended'
    userCategory: 'student' | 'faculty' | 'staff' | 'other'
    departmentId: string | null
    studentOrStaffId: string | null
  } | null
  roles: string[]
  scopedUnitIds: string[]
  unreadCount: number
  isLoaded: boolean
  isSuperAdmin: boolean
  canManage: boolean
  canApprove: boolean
  canViewReports: boolean
  canReviewOrgs: boolean
  hasAdminAccess: boolean
}

const STORAGE_KEY = 'ruet_auth_snapshot_v2'
const CACHE_TTL_MS = 2 * 60 * 1000 // 2 minutes in-memory TTL

let memoryCache: AuthSnapshot | null = null
let memoryCacheTimestamp = 0
let inFlightPromise: Promise<AuthSnapshot> | null = null
const listeners = new Set<(snapshot: AuthSnapshot) => void>()

const EMPTY_UNLOADED_SNAPSHOT: AuthSnapshot = {
  user: null,
  roles: [],
  scopedUnitIds: [],
  unreadCount: 0,
  isLoaded: false,
  isSuperAdmin: false,
  canManage: false,
  canApprove: false,
  canViewReports: false,
  canReviewOrgs: false,
  hasAdminAccess: false,
}

function calculateDerived(
  user: AuthSnapshot['user'],
  roles: string[],
  scopedUnitIds: string[],
  unreadCount = 0
): AuthSnapshot {
  const isSuperAdmin = roles.includes('super_admin')
  const canApprove = roles.some((r) =>
    ['approver', 'department_admin', 'facility_admin', 'super_admin'].includes(r)
  )
  const canManage = roles.some((r) =>
    ['department_admin', 'facility_admin', 'super_admin'].includes(r)
  )
  const canViewReports = roles.some((r) =>
    ['super_admin', 'auditor', 'department_admin', 'facility_admin'].includes(r)
  )
  const canReviewOrgs = roles.some((r) =>
    ['super_admin', 'facility_admin', 'department_admin'].includes(r)
  )
  const hasAdminAccess = isSuperAdmin || canManage || canViewReports || canReviewOrgs

  return {
    user,
    roles,
    scopedUnitIds,
    unreadCount,
    isLoaded: true,
    isSuperAdmin,
    canManage,
    canApprove,
    canViewReports,
    canReviewOrgs,
    hasAdminAccess,
  }
}

function loadFromSessionStorage(): AuthSnapshot | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && parsed.data && Date.now() - parsed.timestamp < CACHE_TTL_MS * 2) {
      return parsed.data as AuthSnapshot
    }
  } catch {
    // Ignore storage parse errors
  }
  return null
}

function saveToSessionStorage(data: AuthSnapshot) {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ data, timestamp: Date.now() }))
  } catch {
    // Ignore quota errors
  }
}

/**
 * Pure SSR-safe getter: reads ONLY module memory cache (never sessionStorage)
 * so first SSR+client hydration matches while client-side navigations stay instant.
 */
export function getMemoryAuthSnapshot(): AuthSnapshot {
  if (typeof window === 'undefined') return EMPTY_UNLOADED_SNAPSHOT
  if (memoryCache && Date.now() - memoryCacheTimestamp < CACHE_TTL_MS) {
    return memoryCache
  }
  return EMPTY_UNLOADED_SNAPSHOT
}

export function getCachedAuthSnapshot(): AuthSnapshot {
  if (typeof window === 'undefined') return EMPTY_UNLOADED_SNAPSHOT
  if (memoryCache && Date.now() - memoryCacheTimestamp < CACHE_TTL_MS) {
    return memoryCache
  }
  const fromStorage = loadFromSessionStorage()
  if (fromStorage) {
    memoryCache = fromStorage
    memoryCacheTimestamp = Date.now()
    return fromStorage
  }
  return EMPTY_UNLOADED_SNAPSHOT
}

export function subscribeAuthSnapshot(cb: (snapshot: AuthSnapshot) => void): () => void {
  listeners.add(cb)
  const existing = getCachedAuthSnapshot()
  if (existing.isLoaded) {
    cb(existing)
  }
  return () => {
    listeners.delete(cb)
  }
}

function notifySubscribers(snapshot: AuthSnapshot) {
  memoryCache = snapshot
  memoryCacheTimestamp = Date.now()
  saveToSessionStorage(snapshot)
  listeners.forEach((cb) => {
    try {
      cb(snapshot)
    } catch (e) {
      console.error('Auth subscriber error:', e)
    }
  })
}

export async function fetchAuthSnapshot(force = false): Promise<AuthSnapshot> {
  if (typeof window === 'undefined') {
    return calculateDerived(null, [], [], 0)
  }

  const existing = getCachedAuthSnapshot()
  if (!force && existing.isLoaded && Date.now() - memoryCacheTimestamp < CACHE_TTL_MS) {
    return existing
  }

  if (inFlightPromise) {
    return inFlightPromise
  }

  inFlightPromise = (async () => {
    try {
      const data = await apiFetch<{
        user: AuthSnapshot['user']
        roles: string[]
        scopedUnitIds: string[]
        unreadCount: number
      }>('/api/auth/me', { cache: 'no-store' })

      const snapshot = calculateDerived(
        data.user ?? null,
        data.roles ?? [],
        data.scopedUnitIds ?? [],
        data.unreadCount ?? 0
      )
      notifySubscribers(snapshot)
      return snapshot
    } catch {
      const empty = calculateDerived(null, [], [], 0)
      notifySubscribers(empty)
      return empty
    } finally {
      inFlightPromise = null
    }
  })()

  return inFlightPromise
}

export function invalidateAuthCache() {
  memoryCache = null
  memoryCacheTimestamp = 0
  clearApiCache()
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {}
  }
  fetchAuthSnapshot(true).catch(() => {})
}

export async function signOutClient(): Promise<void> {
  await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
  memoryCache = null
  memoryCacheTimestamp = 0
  clearApiCache()
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {}
  }
  notifySubscribers(calculateDerived(null, [], [], 0))
}
