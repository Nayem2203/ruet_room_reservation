import { describe, it, expect } from 'vitest'
import { validateEnv, envSchema } from '@/server/validators/env.validator'

describe('Environment Validator', () => {
  it('should validate valid environment configuration successfully', () => {
    const validConfig = {
      NEXT_PUBLIC_SUPABASE_URL: 'https://sample-project.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key-token',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
      NEXT_PUBLIC_DEFAULT_TIMEZONE: 'Asia/Dhaka',
    }

    const validated = validateEnv(validConfig)
    expect(validated.NEXT_PUBLIC_SUPABASE_URL).toBe('https://sample-project.supabase.co')
    expect(validated.NEXT_PUBLIC_DEFAULT_TIMEZONE).toBe('Asia/Dhaka')
  })

  it('should throw an error when NEXT_PUBLIC_SUPABASE_URL is missing or invalid', () => {
    const invalidConfig = {
      NEXT_PUBLIC_SUPABASE_URL: 'invalid-url',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
    }

    expect(() => validateEnv(invalidConfig)).toThrowError(/Environment validation failed/)
  })

  it('should use Asia/Dhaka as default timezone if not provided', () => {
    const minimalConfig = {
      NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-key',
    }

    const parsed = envSchema.parse(minimalConfig)
    expect(parsed.NEXT_PUBLIC_DEFAULT_TIMEZONE).toBe('Asia/Dhaka')
  })
})
