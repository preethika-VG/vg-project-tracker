import { supabase } from '@/lib/supabase/client'
import type { Task, TaskPriority, TaskStatus } from '@/lib/supabase/types'

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  blocked: 'Blocked',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const TASK_STATUSES = Object.keys(TASK_STATUS_LABELS) as TaskStatus[]

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

const TASK_COLUMNS =
  'id, task_key, project_id, title, description, status, priority, due_date, progress, estimated_hours, time_spent_hours, completed_at, created_by, created_at, updated_at'

export interface NewTaskInput {
  project_id: string
  title: string
  description: string | null
  priority: TaskPriority
  due_date: string | null
  estimated_hours: number
}

export type CreateTaskResult =
  | { status: 'ok'; task: { id: string; task_key: string } }
  | { status: 'error'; message: string }

function taskWriteErrorMessage(code: string | undefined, action: 'create' | 'save' = 'create'): string {
  if (code === '42501') return `You do not have permission to ${action} tasks.`
  if (code === '23514') {
    return 'Some values are not allowed. Check the title, hours, progress and status.'
  }
  if (code === '23503') return 'The project or one of the selected people is no longer available.'
  if (code === '23505') return 'One of the selected people is already assigned to this task.'
  return `Could not ${action} the task. Please try again.`
}

export interface TaskDetail {
  task: Task
  project_key: string
  project_name: string
  assignee_ids: string[]
}

export type TaskDetailResult =
  | { status: 'ok'; detail: TaskDetail }
  | { status: 'not_found' }
  | { status: 'error'; message: string }

/** Fetches one task and its assignee ids. "Not found" also covers tasks the user may not see. */
export async function getTaskById(id: string): Promise<TaskDetailResult> {
  const [taskResult, assigneesResult] = await Promise.all([
    supabase
      .from('tasks')
      .select(`${TASK_COLUMNS}, projects(project_key, name)`)
      .eq('id', id)
      .maybeSingle(),
    supabase.from('task_assignees').select('user_id').eq('task_id', id),
  ])

  if (taskResult.error) {
    // 22P02 means the id in the URL is not a valid UUID.
    if (taskResult.error.code === '22P02') return { status: 'not_found' }
    return { status: 'error', message: taskResult.error.message }
  }
  if (assigneesResult.error) return { status: 'error', message: assigneesResult.error.message }
  if (!taskResult.data) return { status: 'not_found' }

  const { projects, ...task } = taskResult.data as unknown as TaskRowWithProject
  const project = Array.isArray(projects) ? projects[0] : projects

  return {
    status: 'ok',
    detail: {
      task: task as Task,
      project_key: project?.project_key ?? '',
      project_name: project?.name ?? 'Unknown project',
      assignee_ids: (assigneesResult.data ?? []).map((row) => row.user_id as string),
    },
  }
}

export interface UpdateTaskInput {
  title: string
  description: string | null
  priority: TaskPriority
  due_date: string | null
  estimated_hours: number
  status: TaskStatus
  progress: number
}

export type UpdateTaskResult = { status: 'ok' } | { status: 'error'; message: string }

/**
 * Updates a task and applies assignee changes. Only admins pass Row Level Security.
 * The key, project and time spent are never sent; the database also refuses key and project changes.
 * The steps are separate requests: the task is saved first, then people are removed and added.
 */
export async function updateTask(
  taskId: string,
  projectId: string,
  input: UpdateTaskInput,
  addIds: string[],
  removeIds: string[]
): Promise<UpdateTaskResult> {
  const { data, error } = await supabase
    .from('tasks')
    .update(input)
    .eq('id', taskId)
    .select('id')

  if (error) return { status: 'error', message: taskWriteErrorMessage(error.code, 'save') }
  // Row Level Security hides rows silently, so zero rows means nothing was changed.
  if (!data || data.length === 0) {
    return {
      status: 'error',
      message: 'The task could not be saved. It may not exist, or you may not have permission.',
    }
  }

  const assigneeFailure: UpdateTaskResult = {
    status: 'error',
    message:
      'The task details were saved, but the assignee changes could not be completed. Reload the page to see the current assignees and try again.',
  }

  if (removeIds.length > 0) {
    const { data: removed, error: removeError } = await supabase
      .from('task_assignees')
      .delete()
      .eq('task_id', taskId)
      .in('user_id', removeIds)
      .select('user_id')

    if (removeError || !removed || removed.length !== removeIds.length) return assigneeFailure
  }

  if (addIds.length > 0) {
    const { error: addError } = await supabase.from('task_assignees').insert(
      addIds.map((user_id) => ({ task_id: taskId, user_id, project_id: projectId }))
    )
    if (addError) return assigneeFailure
  }

  return { status: 'ok' }
}

/**
 * Creates a task and assigns the chosen people. Only admins pass Row Level Security.
 * The key, creator, status, progress and time spent are set by the database.
 * The two steps are separate requests, so if assigning fails the new task is removed
 * again to avoid leaving a half-created task behind.
 */
export async function createTask(
  input: NewTaskInput,
  assigneeIds: string[]
): Promise<CreateTaskResult> {
  const { data, error } = await supabase
    .from('tasks')
    .insert(input)
    .select('id, task_key')
    .single()

  if (error) return { status: 'error', message: taskWriteErrorMessage(error.code) }

  if (assigneeIds.length > 0) {
    const { error: assignError } = await supabase.from('task_assignees').insert(
      assigneeIds.map((user_id) => ({
        task_id: data.id,
        user_id,
        project_id: input.project_id,
      }))
    )

    if (assignError) {
      const { data: removed } = await supabase
        .from('tasks')
        .delete()
        .eq('id', data.id)
        .select('id')

      const cleanedUp = removed !== null && removed.length === 1
      return {
        status: 'error',
        message: cleanedUp
          ? `${taskWriteErrorMessage(assignError.code)} The task was not created.`
          : `The task ${data.task_key} was created but people could not be assigned. Please contact your administrator.`,
      }
    }
  }

  return { status: 'ok', task: data }
}

export interface TaskListItem extends Task {
  project_key: string
  project_name: string
  assignees: string[]
  assignee_ids: string[]
}

export type TasksResult =
  | { status: 'ok'; tasks: TaskListItem[] }
  | { status: 'error'; message: string }

interface TaskRowWithProject extends Task {
  projects: { project_key: string; name: string } | { project_key: string; name: string }[] | null
}

type TaskRow = TaskRowWithProject

/**
 * Lists tasks visible to the signed-in user.
 * Row Level Security decides which rows come back: admins get every task,
 * team members get only tasks assigned to them.
 */
export async function getTasks(): Promise<TasksResult> {
  const [tasksResult, assigneesResult, profilesResult] = await Promise.all([
    supabase
      .from('tasks')
      .select(`${TASK_COLUMNS}, projects(project_key, name)`)
      .order('created_at', { ascending: false }),
    supabase.from('task_assignees').select('task_id, user_id'),
    supabase.from('profiles').select('id, full_name'),
  ])

  if (tasksResult.error) return { status: 'error', message: tasksResult.error.message }
  if (assigneesResult.error) return { status: 'error', message: assigneesResult.error.message }
  if (profilesResult.error) return { status: 'error', message: profilesResult.error.message }

  const names = new Map<string, string>()
  for (const profile of profilesResult.data ?? []) {
    names.set(profile.id as string, (profile.full_name as string) || 'Unnamed user')
  }

  const assigneesByTask = new Map<string, string[]>()
  const assigneeIdsByTask = new Map<string, string[]>()
  for (const row of assigneesResult.data ?? []) {
    const taskId = row.task_id as string
    const list = assigneesByTask.get(taskId) ?? []
    list.push(names.get(row.user_id as string) ?? 'Unknown user')
    assigneesByTask.set(taskId, list)

    const ids = assigneeIdsByTask.get(taskId) ?? []
    ids.push(row.user_id as string)
    assigneeIdsByTask.set(taskId, ids)
  }

  const tasks = ((tasksResult.data ?? []) as unknown as TaskRow[]).map((row) => {
    const { projects, ...task } = row
    const project = Array.isArray(projects) ? projects[0] : projects
    return {
      ...task,
      project_key: project?.project_key ?? '',
      project_name: project?.name ?? 'Unknown project',
      assignees: (assigneesByTask.get(row.id) ?? []).sort((a, b) => a.localeCompare(b)),
      assignee_ids: assigneeIdsByTask.get(row.id) ?? [],
    }
  })

  return { status: 'ok', tasks }
}
