import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { query, queryOne } from '@/backend/db/pool'

export const SESSION_COOKIE_NAME = 'ruet_session'
const SESSION_TTL_DAYS = 7

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex')
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('hex')
}

export function getSessionSecret(): string {
  return process.env.SESSION_SECRET || 'ruet-dev-only-session-secret-change-in-production'
}

export async function createSession(
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateOpaqueToken(32)
  const tokenHash = hashToken(token)
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000)

  await query(
    `INSERT INTO public.user_sessions (user_id, token_hash, expires_at, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, tokenHash, expiresAt.toISOString(), meta?.ipAddress ?? null, meta?.userAgent ?? null]
  )

  return { token, expiresAt }
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies()
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (raw) {
    await query('DELETE FROM public.user_sessions WHERE token_hash = $1', [hashToken(raw)])
  }
  await clearSessionCookie()
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await query('DELETE FROM public.user_sessions WHERE user_id = $1', [userId])
}

export interface SessionRecord {
  sessionId: string
  userId: string
  expiresAt: string
}

export async function readCurrentSession(): Promise<SessionRecord | null> {
  const cookieStore = await cookies()
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (!raw) return null

  const row = await queryOne<{ id: string; user_id: string; expires_at: string }>(
    `SELECT id, user_id, expires_at
     FROM public.user_sessions
     WHERE token_hash = $1 AND expires_at > NOW()
     LIMIT 1`,
    [hashToken(raw)]
  )

  if (!row) return null
  return {
    sessionId: row.id,
    userId: row.user_id,
    expiresAt: row.expires_at,
  }
}
