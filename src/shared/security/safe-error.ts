/**
 * Safe Error Handler & Sanitizer
 * Strips internal PostgreSQL schemas, connection strings, and sensitive stack traces
 * before exposing feedback to public or client surfaces.
 */

const SENSITIVE_PATTERNS = [
  /postgres:\/\/[^@]+@[^/]+\/[^?\s]+/gi,
  /eyJ[a-zA-Z0-9_-]{10,}\.eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}/g, // JWT tokens
  /Key \([^)]+\)=\([^)]+\) already exists/gi,
  /relation "[^"]+" does not exist/gi,
  /syntax error at or near/gi,
]

export function sanitizeErrorMessage(error: unknown, fallback = 'An unexpected system error occurred. Please try again.'): string {
  if (!error) return fallback

  let message = ''
  if (typeof error === 'string') {
    message = error
  } else if (error instanceof Error) {
    message = error.message
  } else if (typeof error === 'object' && 'message' in (error as Record<string, unknown>)) {
    message = String((error as Record<string, unknown>).message)
  } else {
    return fallback
  }

  // Check for sensitive internal leak patterns
  for (const pattern of SENSITIVE_PATTERNS) {
    if (pattern.test(message)) {
      return fallback
    }
  }

  // Known friendly user errors
  if (message.includes('not found') || message.includes('already exists') || message.includes('exceeds capacity') || message.includes('sign in')) {
    return message
  }

  return message
}
