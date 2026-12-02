import { supabase } from '@/lib/supabase/client'
import type { Profile } from '@/lib/supabase/types'

export type CurrentProfileResult =
  | { status: 'authenticated'; profile: Profile }
  | { status: 'unauthenticated' }
  | { status: 'error'; message: string }

/**
 * Fetches the signed-in user's profile.
 * Distinguishes "not signed in" from a genuine failure so callers can react correctly.
 */
export async function getCurrentProfile(): Promise<CurrentProfileResult> {
  // getUser() verifies the session with Supabase Auth (more secure than getSession()).
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    // A missing session is expected when logged out, not a failure.
    if (!userError || userError.name === 'AuthSessionMissingError') {
      return { status: 'unauthenticated' }
    }
    return { status: 'error', message: userError.message }
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, created_at, updated_at')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    return { status: 'error', message: error.message }
  }

  if (!data) {
    return { status: 'error', message: 'Profile not found for this user.' }
  }

  return { status: 'authenticated', profile: data as Profile }
}
