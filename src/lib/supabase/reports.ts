import { supabase } from '@/lib/supabase/client'
import type { Viewer } from '@/lib/supabase/daily-updates'
import type { Project, Task } from '@/lib/supabase/types'

/** Page size for paged reads. Kept under Supabase's default 1,000-row response limit. */
const PAGE_SIZE = 500
/** Ids per request when fetching rows by id, which keeps the request address short. */
const ID_CHUNK = 100

const PROJECT_COLUMNS =
  'id, project_key, name, status, progress, start_date, end_date, estimated_hours, time_spent_hours'
const TASK_COLUMNS =
  'id, task_key, project_id, title, status, priority, due_date, progress, estimated_hours, time_spent_hours, completed_at'

export type ReportProject = Pick<
  Project,
  | 'id'
  | 'project_key'
  | 'name'
  | 'status'
  | 'progress'
  | 'start_date'
  | 'end_date'
  | 'estimated_hours'
  | 'time_spent_hours'
>

export type ReportTask = Pick<
  Task,
  | 'id'
  | 'task_key'
  | 'project_id'
  | 'title'
  | 'status'
  | 'priority'
  | 'due_date'
  | 'progress'
  | 'estimated_hours'
  | 'time_spent_hours'
  | 'completed_at'
>

export interface ReportData {
  projects: ReportProject[]
  tasks: ReportTask[]
}

export type ReportDataResult =
  | { status: 'ok'; data: ReportData }
  | { status: 'error'; message: string }

interface PageResponse {
  data: unknown[] | null
  error: { message: string } | null
}

type Fetched<T> = { ok: true; rows: T[] } | { ok: false; message: string }

/** Reads every row of a query, one page at a time, so the 1,000-row limit never cuts results off. */
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<PageResponse>
): Promise<Fetched<T>> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) return { ok: false, message: error.message }
    const batch = (data ?? []) as T[]
    rows.push(...batch)
    if (batch.length < PAGE_SIZE) return { ok: true, rows }
  }
}

/** Reads rows by id in small groups. Each group is far below the row limit. */
async function fetchByIds<T>(
  table: 'projects' | 'tasks',
  columns: string,
  ids: string[]
): Promise<Fetched<T>> {
  const rows: T[] = []
  for (let start = 0; start < ids.length; start += ID_CHUNK) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .in('id', ids.slice(start, start + ID_CHUNK))
    if (error) return { ok: false, message: error.message }
    rows.push(...((data ?? []) as unknown as T[]))
  }
  return { ok: true, rows }
}

/** Hours and progress arrive as numbers; coerce defensively so totals never concatenate text. */
function normaliseProject(row: ReportProject): ReportProject {
  return {
    ...row,
    progress: Number(row.progress),
    estimated_hours: Number(row.estimated_hours),
    time_spent_hours: Number(row.time_spent_hours),
  }
}

function normaliseTask(row: ReportTask): ReportTask {
  return {
    ...row,
    progress: Number(row.progress),
    estimated_hours: Number(row.estimated_hours),
    time_spent_hours: Number(row.time_spent_hours),
  }
}

/**
 * Loads the projects and tasks the signed-in user may report on.
 * Row Level Security is the primary control. Team Members are also limited here to the projects
 * they belong to and the tasks assigned to them (defence in depth). Admins read everything.
 */
export async function getReportData(viewer: Viewer): Promise<ReportDataResult> {
  if (viewer.isAdmin) {
    const [projects, tasks] = await Promise.all([
      fetchAll<ReportProject>((from, to) =>
        supabase.from('projects').select(PROJECT_COLUMNS).order('id').range(from, to)
      ),
      fetchAll<ReportTask>((from, to) =>
        supabase.from('tasks').select(TASK_COLUMNS).order('id').range(from, to)
      ),
    ])
    if (!projects.ok) return { status: 'error', message: projects.message }
    if (!tasks.ok) return { status: 'error', message: tasks.message }
    return {
      status: 'ok',
      data: { projects: projects.rows.map(normaliseProject), tasks: tasks.rows.map(normaliseTask) },
    }
  }

  const [memberships, assignments] = await Promise.all([
    fetchAll<{ project_id: string }>((from, to) =>
      supabase
        .from('project_members')
        .select('project_id')
        .eq('user_id', viewer.id)
        .order('project_id')
        .range(from, to)
    ),
    fetchAll<{ task_id: string }>((from, to) =>
      supabase
        .from('task_assignees')
        .select('task_id')
        .eq('user_id', viewer.id)
        .order('task_id')
        .range(from, to)
    ),
  ])
  if (!memberships.ok) return { status: 'error', message: memberships.message }
  if (!assignments.ok) return { status: 'error', message: assignments.message }

  const [projects, tasks] = await Promise.all([
    fetchByIds<ReportProject>(
      'projects',
      PROJECT_COLUMNS,
      memberships.rows.map((row) => row.project_id)
    ),
    fetchByIds<ReportTask>(
      'tasks',
      TASK_COLUMNS,
      assignments.rows.map((row) => row.task_id)
    ),
  ])
  if (!projects.ok) return { status: 'error', message: projects.message }
  if (!tasks.ok) return { status: 'error', message: tasks.message }

  return {
    status: 'ok',
    data: { projects: projects.rows.map(normaliseProject), tasks: tasks.rows.map(normaliseTask) },
  }
}
