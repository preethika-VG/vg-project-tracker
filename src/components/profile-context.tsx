'use client'

import { createContext, useContext } from 'react'
import type { Profile, UserRole } from '@/lib/supabase/types'

export interface AppProfile {
  profile: Profile
  fullName: string
  role: UserRole
  isAdmin: boolean
}

const ProfileContext = createContext<AppProfile | null>(null)

export const ProfileProvider = ProfileContext.Provider

/** Returns the signed-in user's profile. Only valid inside the (app) layout. */
export function useAppProfile(): AppProfile {
  const value = useContext(ProfileContext)
  if (!value) {
    throw new Error('useAppProfile must be used inside the app layout')
  }
  return value
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  team_member: 'Team Member',
}
