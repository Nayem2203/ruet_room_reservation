import { createClient } from '@/lib/supabase/server'
import { AppError } from '@/server/errors/app-error'

export interface AuthenticatedUser {
  id: string
  email: string
  fullName?: string
}

/**
 * Retrieves the currently authenticated Supabase user from request cookies.
 * Returns null if unauthenticated, or throws AppError if required is true.
 */
export async function getAuthenticatedUser(required = false): Promise<AuthenticatedUser | null> {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user) {
    if (required) {
      throw AppError.unauthenticated('Please sign in to perform this action')
    }
    return null
  }

  return {
    id: user.id,
    email: user.email || '',
    fullName: user.user_metadata?.full_name,
  }
}
