'use client'

import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { getCurrentProfile } from '@/lib/supabase/get-profile'
import type { Profile, UserRole } from '@/lib/supabase/types'

interface CurrentProfileState {
  profile: Profile | null
  fullName: string | null
  role: UserRole | null
  isAdmin: boolean
  isAuthenticated: boolean
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

export function useCurrentProfile(): CurrentProfileState {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const result = await getCurrentProfile()

    if (result.status === 'authenticated') {
      setProfile(result.profile)
      setError(null)
    } else if (result.status === 'unauthenticated') {
      setProfile(null)
      setError(null)
    } else {
      setProfile(null)
      setError(result.message)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    // Supabase fires INITIAL_SESSION on subscribe, which covers the first load,
    // then SIGNED_IN / SIGNED_OUT / USER_UPDATED for later changes.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (
        event === 'INITIAL_SESSION' ||
        event === 'SIGNED_IN' ||
        event === 'SIGNED_OUT' ||
        event === 'USER_UPDATED'
      ) {
        void load()
      }
    })

    return () => data.subscription.unsubscribe()
  }, [load])

  return {
    profile,
    fullName: profile?.full_name ?? null,
    role: profile?.role ?? null,
    isAdmin: profile?.role === 'admin',
    isAuthenticated: profile !== null,
    loading,
    error,
    refresh: load,
  }
}
