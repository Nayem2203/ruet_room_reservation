/**
 * Simple, efficient sliding-window rate limiter for sensitive routes
 * (Sign up, login, booking creation, membership requests).
 */

interface RateLimitRecord {
  timestamps: number[]
}

const memoryStore = new Map<string, RateLimitRecord>()

// Periodically clean up entries older than 10 minutes to prevent memory leaks
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const cutoff = Date.now() - 10 * 60 * 1000
    for (const [key, record] of memoryStore.entries()) {
      record.timestamps = record.timestamps.filter((t) => t > cutoff)
      if (record.timestamps.length === 0) {
        memoryStore.delete(key)
      }
    }
  }, 5 * 60 * 1000)
}

export interface RateLimitOptions {
  limit: number
  windowMs: number
}

export function checkRateLimit(
  identifier: string,
  options: RateLimitOptions = { limit: 20, windowMs: 60 * 1000 }
): { success: boolean; remaining: number; resetMs: number } {
  const now = Date.now()
  const cutoff = now - options.windowMs

  let record = memoryStore.get(identifier)
  if (!record) {
    record = { timestamps: [] }
    memoryStore.set(identifier, record)
  }

  // Retain only requests within current window
  record.timestamps = record.timestamps.filter((t) => t > cutoff)

  if (record.timestamps.length >= options.limit) {
    const oldest = record.timestamps[0]
    const resetMs = oldest ? oldest + options.windowMs - now : options.windowMs
    return {
      success: false,
      remaining: 0,
      resetMs: Math.max(0, resetMs),
    }
  }

  record.timestamps.push(now)
  return {
    success: true,
    remaining: options.limit - record.timestamps.length,
    resetMs: options.windowMs,
  }
}
