export class ApiClientError extends Error {
  public readonly code: string
  public readonly statusCode: number
  public readonly fieldErrors?: Record<string, string[]>

  constructor(
    message: string,
    code = 'BAD_REQUEST',
    statusCode = 400,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
    this.statusCode = statusCode
    this.fieldErrors = fieldErrors
  }
}

interface CacheEntry {
  data: unknown
  timestamp: number
}

const DEFAULT_CACHE_TTL_MS = 60_000 // 60 seconds SWR cache for smooth navigation
const apiGetCache = new Map<string, CacheEntry>()
const inFlightGetRequests = new Map<string, Promise<unknown>>()

export function getCachedApiData<T = unknown>(
  url: string,
  maxAgeMs = DEFAULT_CACHE_TTL_MS
): T | null {
  if (typeof window === 'undefined') return null
  const entry = apiGetCache.get(url)
  if (!entry) return null
  if (Date.now() - entry.timestamp > maxAgeMs) {
    return null
  }
  return entry.data as T
}

export function clearApiCache(prefix?: string): void {
  if (!prefix) {
    apiGetCache.clear()
    return
  }
  for (const key of apiGetCache.keys()) {
    if (key.startsWith(prefix)) {
      apiGetCache.delete(key)
    }
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase()
  const isBrowserGet =
    typeof window !== 'undefined' &&
    method === 'GET' &&
    options.cache !== 'no-store'

  if (isBrowserGet) {
    const existing = inFlightGetRequests.get(url)
    if (existing) {
      return existing as Promise<T>
    }
  }

  const execute = async (): Promise<T> => {
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData

    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers as Record<string, string> | undefined),
    }

    const res = await fetch(url, {
      credentials: 'include',
      ...options,
      headers,
    })

    const text = await res.text()
    let parsed: unknown = null
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {
      parsed = null
    }

    if (!res.ok) {
      const errObj = (
        parsed as {
          error?: { code?: string; message?: string; fieldErrors?: Record<string, string[]> }
        }
      )?.error
      const fieldErrorText = errObj?.fieldErrors
        ? Object.values(errObj.fieldErrors)
            .flat()
            .filter(Boolean)
            .join(' · ')
        : ''
      const baseMsg =
        errObj?.message ||
        (parsed as { message?: string })?.message ||
        `Request failed (${res.status})`
      const msg =
        fieldErrorText && (baseMsg === 'Validation failed' || errObj?.code === 'VALIDATION_ERROR')
          ? fieldErrorText
          : baseMsg
      throw new ApiClientError(
        msg,
        errObj?.code || 'REQUEST_FAILED',
        res.status,
        errObj?.fieldErrors
      )
    }

    if (method === 'GET' && typeof window !== 'undefined') {
      apiGetCache.set(url, { data: parsed, timestamp: Date.now() })
    } else if (method !== 'GET' && typeof window !== 'undefined') {
      clearApiCache()
    }

    return parsed as T
  }

  if (isBrowserGet) {
    const promise = execute().finally(() => {
      inFlightGetRequests.delete(url)
    })
    inFlightGetRequests.set(url, promise)
    return promise
  }

  return execute()
}
