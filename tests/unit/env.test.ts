import { describe, it, expect } from 'vitest'
import { validateEnv, envSchema } from '@/backend/validators/env.validator'

describe('Environment Validator', () => {
  it('should validate valid PostgreSQL environment configuration successfully', () => {
    const validConfig = {
      DATABASE_URL: 'postgresql://postgres:secret@localhost:5432/ruet_rooms',
      SESSION_SECRET: 'a-very-secure-session-secret-key',
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
      NEXT_PUBLIC_DEFAULT_TIMEZONE: 'Asia/Dhaka',
      STORAGE_ROOT: './storage',
    }

    const validated = validateEnv(validConfig)
    expect(validated.DATABASE_URL).toBe('postgresql://postgres:secret@localhost:5432/ruet_rooms')
    expect(validated.NEXT_PUBLIC_DEFAULT_TIMEZONE).toBe('Asia/Dhaka')
    expect(validated.STORAGE_ROOT).toBe('./storage')
  })

  it('should throw an error when DATABASE_URL is missing or not a PostgreSQL URL', () => {
    expect(() => validateEnv({})).toThrowError(/Environment validation failed/)
    expect(() =>
      validateEnv({ DATABASE_URL: 'mysql://localhost:3306/db' })
    ).toThrowError(/Environment validation failed/)
  })

  it('should reject too-short SESSION_SECRET when provided', () => {
    expect(() =>
      validateEnv({
        DATABASE_URL: 'postgresql://localhost:5432/ruet',
        SESSION_SECRET: 'short',
      })
    ).toThrowError(/Environment validation failed/)
  })

  it('should use Asia/Dhaka and ./storage as defaults if not provided', () => {
    const minimalConfig = {
      DATABASE_URL: 'postgres://localhost:5432/ruet_rooms',
    }

    const parsed = envSchema.parse(minimalConfig)
    expect(parsed.NEXT_PUBLIC_DEFAULT_TIMEZONE).toBe('Asia/Dhaka')
    expect(parsed.STORAGE_ROOT).toBe('./storage')
  })
})
