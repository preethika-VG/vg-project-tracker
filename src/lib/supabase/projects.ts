import { supabase } from '@/lib/supabase/client'
import type { Project, ProjectStatus } from '@/lib/supabase/types'

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  on_hold: 'On hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const PROJECT_STATUSES = Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]

const PROJECT_COLUMNS =
  'id, project_key, name, description, start_date, end_date, progress, status, estimated_hours, time_spent_hours, created_by, created_at, updated_at'

export type ProjectResult =
  | { status: 'ok'; project: Project }
  | { status: 'not_found' }
  | { status: 'error'; message: string }

/** Fetches one project. "Not found" also covers projects the user is not allowed to see. */
export async function getProjectById(id: string): Promise<ProjectResult> {
  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_COLUMNS)
    .eq('id', id)
    .maybeSingle()

  if (error) {
    // 22P02 means the id in the URL is not a valid UUID.
    if (error.code === '22P02') return { status: 'not_found' }
    return { status: 'error', message: error.message }
  }
  if (!data) return { status: 'not_found' }
  return { status: 'ok', project: data as Project }
}

export interface NewProjectInput {
  name: string
  description: string | null
  start_date: string | null
  end_date: string | null
  estimated_hours: number
  status: ProjectStatus
}

export type CreateProjectResult =
  | { status: 'ok'; project: { id: string; project_key: string } }
  | { status: 'error'; message: string }

/**
 * Creates a project. Only admins pass Row Level Security.
 * The key, creator, progress and time spent are set by the database, never by the client.
 */
export async function createProject(input: NewProjectInput): Promise<CreateProjectResult> {
  const { data, error } = await supabase
    .from('projects')
    .insert(input)
    .select('id, project_key')
    .single()

  if (error) {
    return { status: 'error', message: writeErrorMessage(error.code, 'create') }
  }

  return { status: 'ok', project: data }
}

export interface UpdateProjectInput extends NewProjectInput {
  progress: number
}

export type UpdateProjectResult = { status: 'ok' } | { status: 'error'; message: string }

/**
 * Updates a project. Only admins pass Row Level Security.
 * The key and time spent are never sent; the database also refuses key changes.
 */
export async function updateProject(
  id: string,
  input: UpdateProjectInput
): Promise<UpdateProjectResult> {
  const { data, error } = await supabase
    .from('projects')
    .update(input)
    .eq('id', id)
    .select('id')

  if (error) {
    return { status: 'error', message: writeErrorMessage(error.code, 'save') }
  }
  // Row Level Security hides rows silently, so zero rows means nothing was changed.
  if (!data || data.length === 0) {
    return {
      status: 'error',
      message: 'The project could not be saved. It may not exist, or you may not have permission.',
    }
  }
  return { status: 'ok' }
}

function writeErrorMessage(code: string | undefined, action: 'create' | 'save'): string {
  if (code === '42501') return `You do not have permission to ${action} projects.`
  if (code === '23514') return 'Some values are not allowed. Check the name, dates, hours and progress.'
  return `Could not ${action} the project. Please try again.`
}

export type ProjectsResult =
  | { status: 'ok'; projects: Project[] }
  | { status: 'error'; message: string }

/**
 * Lists projects visible to the signed-in user.
 * Row Level Security decides which rows come back: admins get every project,
 * team members get only projects they are assigned to.
 */
export async function getProjects(): Promise<ProjectsResult> {
  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_COLUMNS)
    .order('created_at', { ascending: false })

  if (error) {
    return { status: 'error', message: error.message }
  }

  return { status: 'ok', projects: (data ?? []) as Project[] }
}
