import { z } from 'zod'

export const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY is required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().default('http://localhost:3000'),
  NEXT_PUBLIC_DEFAULT_TIMEZONE: z.string().default('Asia/Dhaka'),
  EMAIL_PROVIDER_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().email().optional(),
})

export type EnvConfig = z.infer<typeof envSchema>

/**
 * Validates process.env variables and returns typed configuration.
 * Throws a formatted error if required variables are missing or malformed.
 */
export function validateEnv(env: Record<string, string | undefined> = process.env): EnvConfig {
  const result = envSchema.safeParse(env)

  if (!result.success) {
    const errorDetails = result.error.format()
    const errorMessages = Object.entries(errorDetails)
      .filter(([key]) => key !== '_errors')
      .map(([key, value]) => `  - ${key}: ${(value as { _errors: string[] })?._errors?.join(', ')}`)
      .join('\n')

    throw new Error(`Environment validation failed:\n${errorMessages}`)
  }

  return result.data
}
