import { supabase } from '@/lib/supabase/client'
import type { DailyUpdate, DailyUpdateStatus } from '@/lib/supabase/types'

export const DAILY_UPDATE_STATUSES: DailyUpdateStatus[] = [
  'not_started',
  'in_progress',
  'blocked',
  'completed',
]

/** Team Members may add or change updates for today and the previous six days (7 calendar dates). */
export const EDIT_WINDOW_DAYS = 7
const LIST_LIMIT = 500

const UPDATE_COLUMNS =
  'id, user_id, task_id, project_id, update_date, hours_spent, completed_today, comments, issues_blockers, tomorrow_plan, task_status, task_progress, created_at, updated_at'

/** Today as a local calendar date (YYYY-MM-DD). Call from effects or handlers, not during render. */
export function todayLocal(): string {
  return new Date().toLocaleDateString('en-CA')
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

export function earliestEditableDate(today: string): string {
  return addDays(today, -(EDIT_WINDOW_DAYS - 1))
}

// The database writes these messages for users, so they are safe to show as they are.
const DATABASE_MESSAGE_PREFIXES = [
  'Updates can only',
  'Updates cannot',
  'The update date',
  'Total hours for one person',
  'The author, task',
]

function writeErrorMessage(
  error: { code?: string; message?: string },
  action: 'add' | 'save' | 'delete'
): string {
  if (
    error.code === 'P0001' &&
    error.message &&
    DATABASE_MESSAGE_PREFIXES.some((prefix) => error.message!.startsWith(prefix))
  ) {
    return error.message
  }
  if (error.code === '23505') {
    return 'You already have an update for this task on this date. Edit that update instead.'
  }
  if (error.code === '23514') {
    return 'Some values are not allowed. Check the hours, status, progress and text.'
  }
  if (error.code === '42501') return `You do not have permission to ${action} this update.`
  if (error.code === '23503') return 'The task is no longer available.'
  return `Could not ${action} the update. Please try again.`
}

// ---------------------------------------------------------------------------
// Assigned tasks (the choices in the form)
// ---------------------------------------------------------------------------

export interface AssignedTask {
  id: string
  task_key: string
  title: string
  project_id: string
  project_name: string
  status: DailyUpdateStatus
  progress: number
}

export type AssignedTasksResult =
  | { status: 'ok'; tasks: AssignedTask[] }
  | { status: 'error'; message: string }

interface AssignedTaskRow {
  id: string
  task_key: string
  title: string
  project_id: string
  status: DailyUpdateStatus
  progress: number
  projects: { name: string } | { name: string }[] | null
}

/** Open tasks assigned to this person. Cancelled tasks cannot receive updates. */
export async function getMyAssignedTasks(userId: string): Promise<AssignedTasksResult> {
  const { data: links, error: linkError } = await supabase
    .from('task_assignees')
    .select('task_id')
    .eq('user_id', userId)

  if (linkError) return { status: 'error', message: linkError.message }

  const ids = (links ?? []).map((row) => row.task_id as string)
  if (ids.length === 0) return { status: 'ok', tasks: [] }

  const { data, error } = await supabase
    .from('tasks')
    .select('id, task_key, title, project_id, status, progress, projects(name)')
    .in('id', ids)
    .neq('status', 'cancelled')
    .order('created_at', { ascending: false })

  if (error) return { status: 'error', message: error.message }

  const tasks = ((data ?? []) as unknown as AssignedTaskRow[]).map((row) => {
    const project = Array.isArray(row.projects) ? row.projects[0] : row.projects
    return {
      id: row.id,
      task_key: row.task_key,
      title: row.title,
      project_id: row.project_id,
      project_name: project?.name ?? 'Unknown project',
      status: row.status,
      progress: row.progress,
    }
  })

  return { status: 'ok', tasks }
}

// ---------------------------------------------------------------------------
// Listing
// ---------------------------------------------------------------------------

export interface DailyUpdateFilters {
  fromDate: string | null
  toDate: string | null
  userId: string | null
}

/** The signed-in user, used to scope reads for Team Members as a safeguard on top of RLS. */
export interface Viewer {
  id: string
  isAdmin: boolean
}

export interface DailyUpdateListItem extends DailyUpdate {
  task_key: string
  task_title: string
  project_name: string
  author_name: string
}

export interface PersonOption {
  id: string
  name: string
}

export type DailyUpdatesResult =
  | { status: 'ok'; updates: DailyUpdateListItem[]; people: PersonOption[]; truncated: boolean }
  | { status: 'error'; message: string }

/**
 * Lists daily updates visible to the signed-in user, newest first.
 * Row Level Security decides which rows come back: admins get everyone's, team members only their own.
 * Team Members are also filtered to their own rows here, whatever the filters say (defence in depth).
 */
export async function getDailyUpdates(
  filters: DailyUpdateFilters,
  viewer: Viewer
): Promise<DailyUpdatesResult> {
  let query = supabase
    .from('daily_updates')
    .select(UPDATE_COLUMNS)
    .order('update_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(LIST_LIMIT)

  if (filters.fromDate) query = query.gte('update_date', filters.fromDate)
  if (filters.toDate) query = query.lte('update_date', filters.toDate)
  if (!viewer.isAdmin) query = query.eq('user_id', viewer.id)
  else if (filters.userId) query = query.eq('user_id', filters.userId)

  const [updatesResult, tasksResult, projectsResult, profilesResult] = await Promise.all([
    query,
    supabase.from('tasks').select('id, task_key, title'),
    supabase.from('projects').select('id, name'),
    supabase.from('profiles').select('id, full_name'),
  ])

  if (updatesResult.error) return { status: 'error', message: updatesResult.error.message }
  if (tasksResult.error) return { status: 'error', message: tasksResult.error.message }
  if (projectsResult.error) return { status: 'error', message: projectsResult.error.message }
  if (profilesResult.error) return { status: 'error', message: profilesResult.error.message }

  const tasks = new Map<string, { task_key: string; title: string }>()
  for (const task of tasksResult.data ?? []) {
    tasks.set(task.id as string, { task_key: task.task_key as string, title: task.title as string })
  }

  const projects = new Map<string, string>()
  for (const project of projectsResult.data ?? []) {
    projects.set(project.id as string, project.name as string)
  }

  const names = new Map<string, string>()
  const people: PersonOption[] = []
  for (const profile of profilesResult.data ?? []) {
    const name = (profile.full_name as string) || 'Unnamed user'
    names.set(profile.id as string, name)
    people.push({ id: profile.id as string, name })
  }
  people.sort((a, b) => a.name.localeCompare(b.name))

  const rows = (updatesResult.data ?? []) as unknown as DailyUpdate[]
  const updates = rows.map((row) => {
    // A task can stop being visible to its author once they are unassigned from it.
    const task = tasks.get(row.task_id)
    return {
      ...row,
      task_key: task?.task_key ?? '',
      task_title: task?.title ?? 'Task no longer assigned to you',
      project_name: projects.get(row.project_id) ?? 'Unknown project',
      author_name: names.get(row.user_id) ?? 'Unknown user',
    }
  })

  return { status: 'ok', updates, people, truncated: rows.length >= LIST_LIMIT }
}

// ---------------------------------------------------------------------------
// Single update
// ---------------------------------------------------------------------------

export type DailyUpdateResult =
  | { status: 'ok'; update: DailyUpdate; taskLabel: string }
  | { status: 'not_found' }
  | { status: 'error'; message: string }

export async function getDailyUpdateById(id: string, viewer: Viewer): Promise<DailyUpdateResult> {
  let query = supabase.from('daily_updates').select(UPDATE_COLUMNS).eq('id', id)
  // Team Members can only ever load their own update (defence in depth on top of RLS).
  if (!viewer.isAdmin) query = query.eq('user_id', viewer.id)
  const { data, error } = await query.maybeSingle()

  if (error) {
    // 22P02 means the id in the URL is not a valid UUID.
    if (error.code === '22P02') return { status: 'not_found' }
    return { status: 'error', message: error.message }
  }
  if (!data) return { status: 'not_found' }

  const update = data as unknown as DailyUpdate
  const { data: task } = await supabase
    .from('tasks')
    .select('task_key, title')
    .eq('id', update.task_id)
    .maybeSingle()

  return {
    status: 'ok',
    update,
    taskLabel: task ? `${task.task_key} - ${task.title}` : 'Task no longer assigned to you',
  }
}

// ---------------------------------------------------------------------------
// Writes. The database enforces every rule; these only report what it says.
// ---------------------------------------------------------------------------

export interface NewDailyUpdateInput {
  user_id: string
  task_id: string
  project_id: string
  update_date: string
  hours_spent: number
  completed_today: string
  comments: string | null
  issues_blockers: string | null
  tomorrow_plan: string | null
  task_status: DailyUpdateStatus
  task_progress: number
}

export type EditDailyUpdateInput = Pick<
  NewDailyUpdateInput,
  | 'hours_spent'
  | 'completed_today'
  | 'comments'
  | 'issues_blockers'
  | 'tomorrow_plan'
  | 'task_status'
  | 'task_progress'
>

export type WriteResult = { status: 'ok' } | { status: 'error'; message: string }

/** Adds an update as the signed-in user. Hours, status and progress reach the task through database triggers. */
export async function createDailyUpdate(input: NewDailyUpdateInput): Promise<WriteResult> {
  const { error } = await supabase.from('daily_updates').insert(input)
  if (error) return { status: 'error', message: writeErrorMessage(error, 'add') }
  return { status: 'ok' }
}

export async function updateDailyUpdate(
  id: string,
  input: EditDailyUpdateInput
): Promise<WriteResult> {
  const { data, error } = await supabase
    .from('daily_updates')
    .update(input)
    .eq('id', id)
    .select('id')

  if (error) return { status: 'error', message: writeErrorMessage(error, 'save') }
  // Row Level Security hides rows silently, so zero rows means nothing was changed.
  if (!data || data.length === 0) {
    return {
      status: 'error',
      message: 'The update could not be saved. It may not exist, or you may not have permission.',
    }
  }
  return { status: 'ok' }
}

export async function deleteDailyUpdate(id: string): Promise<WriteResult> {
  const { data, error } = await supabase
    .from('daily_updates')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) return { status: 'error', message: writeErrorMessage(error, 'delete') }
  if (!data || data.length === 0) {
    return {
      status: 'error',
      message: 'The update could not be deleted. It may not exist, or you may not have permission.',
    }
  }
  return { status: 'ok' }
}
