import { supabase } from '@/lib/supabase/client'
import type { UserRole } from '@/lib/supabase/types'

export interface ProjectMember {
  user_id: string
  added_at: string
  full_name: string
  role: UserRole
}

export interface AssignableUser {
  id: string
  full_name: string
}

export type MembersResult<T> =
  | { status: 'ok'; data: T }
  | { status: 'error'; message: string }

export type ActionResult = { status: 'ok' } | { status: 'error'; message: string }

interface MemberRow {
  user_id: string
  added_at: string
  profiles: { full_name: string; role: UserRole } | { full_name: string; role: UserRole }[] | null
}

/** Lists the members of a project. Row Level Security limits this to admins and the project's own members. */
export async function getProjectMembers(
  projectId: string
): Promise<MembersResult<ProjectMember[]>> {
  const { data, error } = await supabase
    .from('project_members')
    .select('user_id, added_at, profiles!user_id(full_name, role)')
    .eq('project_id', projectId)

  if (error) return { status: 'error', message: error.message }

  const members = ((data ?? []) as unknown as MemberRow[]).map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
    return {
      user_id: row.user_id,
      added_at: row.added_at,
      full_name: profile?.full_name ?? '',
      role: profile?.role ?? ('team_member' as UserRole),
    }
  })
  members.sort((a, b) => a.full_name.localeCompare(b.full_name))

  return { status: 'ok', data: members }
}

/** Lists Team Members who can be assigned. Only admins can read every profile. */
export async function getAssignableUsers(): Promise<MembersResult<AssignableUser[]>> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('role', 'team_member')
    .order('full_name')

  if (error) return { status: 'error', message: error.message }
  return { status: 'ok', data: (data ?? []) as AssignableUser[] }
}

export async function addProjectMember(projectId: string, userId: string): Promise<ActionResult> {
  const { error } = await supabase
    .from('project_members')
    .insert({ project_id: projectId, user_id: userId })

  if (!error) return { status: 'ok' }
  if (error.code === '23505') {
    return { status: 'error', message: 'This person is already assigned to the project.' }
  }
  if (error.code === '42501') {
    return { status: 'error', message: 'You do not have permission to assign members.' }
  }
  return { status: 'error', message: 'Could not assign the member. Please try again.' }
}

export async function removeProjectMember(
  projectId: string,
  userId: string
): Promise<ActionResult> {
  const { data, error } = await supabase
    .from('project_members')
    .delete()
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .select('user_id')

  if (error) return { status: 'error', message: 'Could not remove the member. Please try again.' }
  // Row Level Security hides rows silently, so zero rows means nothing was removed.
  if (!data || data.length === 0) {
    return { status: 'error', message: 'You do not have permission to remove this member.' }
  }
  return { status: 'ok' }
}
