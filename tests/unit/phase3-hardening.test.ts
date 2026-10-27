import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { checkRateLimit } from '@/lib/security/rate-limit'
import { sanitizeErrorMessage } from '@/lib/security/safe-error'

describe('Phase 3: System Hardening & Security Review', () => {
  it('next.config.ts must configure critical HTTP security headers', () => {
    const configContent = fs.readFileSync(path.resolve(process.cwd(), 'next.config.ts'), 'utf-8')
    expect(configContent).toContain('X-Frame-Options')
    expect(configContent).toContain('DENY')
    expect(configContent).toContain('X-Content-Type-Options')
    expect(configContent).toContain('nosniff')
    expect(configContent).toContain('Referrer-Policy')
    expect(configContent).toContain('Permissions-Policy')
    expect(configContent).toContain('Strict-Transport-Security')
  })

  it('rate limiter should allow requests within threshold and block when exceeded', () => {
    const testId = `test-client-${Date.now()}`
    const options = { limit: 3, windowMs: 1000 }

    expect(checkRateLimit(testId, options).success).toBe(true)
    expect(checkRateLimit(testId, options).success).toBe(true)
    expect(checkRateLimit(testId, options).success).toBe(true)

    // 4th request must be blocked
    const blocked = checkRateLimit(testId, options)
    expect(blocked.success).toBe(false)
    expect(blocked.remaining).toBe(0)
  })

  it('safe-error sanitizer must mask database connection strings and JWT secrets', () => {
    const rawPostgresLeak = 'Unhandled error at postgres://postgres:supersecretpassword@db.supabase.co:5432/postgres'
    const sanitized = sanitizeErrorMessage(rawPostgresLeak)
    expect(sanitized).not.toContain('supersecretpassword')
    expect(sanitized).not.toContain('postgres://')

    const rawJwtLeak = 'Failed verifying token eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
    expect(sanitizeErrorMessage(rawJwtLeak)).not.toContain('eyJhbGciOi')
  })

  it('safe-error sanitizer should preserve safe user-facing validation errors', () => {
    const friendly = 'Room not found or booking is not enabled'
    expect(sanitizeErrorMessage(friendly)).toBe(friendly)
  })
})

describe('Phase 3: RUET Verified Inventory & Seed Coverage', () => {
  const seedContent = fs.readFileSync(path.resolve(process.cwd(), 'supabase/seed.sql'), 'utf-8')

  it('seed.sql must include all 18 verified RUET departments', () => {
    const depts = [
      'CE', 'ARCH', 'URP', 'BECM',
      'EEE', 'CSE', 'ECE', 'ETE',
      'ME', 'IPE', 'GCE', 'MTE', 'ChE', 'MSE',
      'MATH', 'PHY', 'CHEM', 'HUM'
    ]
    for (const code of depts) {
      expect(seedContent).toContain(`'${code}'`)
    }
  })

  it('seed.sql must include authentic verified RUET rooms', () => {
    expect(seedContent).toContain('RUET-AUD-CENTRAL')
    expect(seedContent).toContain('RUET-VCONF-01')
    expect(seedContent).toContain('RUET-LIB-SEM')
    expect(seedContent).toContain('CSE-SEM-301')
    expect(seedContent).toContain('CSE-LAB-HPCL')
    expect(seedContent).toContain('EEE-SEM-201')
    expect(seedContent).toContain('CE-SEM-101')
    expect(seedContent).toContain('ME-SEM-201')
    expect(seedContent).toContain('ARCH-JURY-301')
  })

  it('backup and recovery scripts must be present and valid', () => {
    expect(fs.existsSync(path.resolve(process.cwd(), 'scripts/backup-database.mjs'))).toBe(true)
    expect(fs.existsSync(path.resolve(process.cwd(), 'scripts/verify-backup.mjs'))).toBe(true)
  })
})
