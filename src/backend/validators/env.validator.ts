import { z } from 'zod'

export const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine(
      (val) => val.startsWith('postgresql://') || val.startsWith('postgres://'),
      'DATABASE_URL must be a valid PostgreSQL connection string (postgresql:// or postgres://)'
    ),
  SESSION_SECRET: z.string().min(16, 'SESSION_SECRET must be at least 16 characters').optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().default('http://localhost:3000'),
  NEXT_PUBLIC_DEFAULT_TIMEZONE: z.string().default('Asia/Dhaka'),
  STORAGE_ROOT: z.string().default('./storage'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().email().optional().or(z.literal('')),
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
