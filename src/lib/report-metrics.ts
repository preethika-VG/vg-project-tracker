import type { ReportProject, ReportTask } from '@/lib/supabase/reports'
import type { TaskStatus } from '@/lib/supabase/types'

/** Statuses of work that is still open. Completed and cancelled tasks are not. */
const OPEN_STATUSES: TaskStatus[] = ['not_started', 'in_progress', 'blocked']

export const isActiveProject = (project: ReportProject) => project.status !== 'cancelled'
export const isActiveTask = (task: ReportTask) => task.status !== 'cancelled'

/** The local calendar date (YYYY-MM-DD) of a timestamp, or null when there is none. */
export function localDateOf(timestamp: string | null): string | null {
  if (!timestamp) return null
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('en-CA')
}

/** Time is exceeded only when an estimate exists and the time spent is above it. */
export function isExceeded(spent: number, estimated: number): boolean {
  return estimated > 0 && spent > estimated
}

/** Share of the estimate used, as a whole percent. Null when there is no estimate (avoids dividing by zero). */
export function usagePercent(spent: number, estimated: number): number | null {
  return estimated > 0 ? Math.round((spent / estimated) * 100) : null
}

export function isOverdue(task: ReportTask, today: string): boolean {
  return (
    task.due_date !== null &&
    task.due_date < today &&
    task.status !== 'completed' &&
    task.status !== 'cancelled'
  )
}

export interface DashboardMetrics {
  totalProjects: number
  totalTasks: number
  completedProjects: number
  overdueTasks: number
  blockedTasks: number
  timeExceeded: number
  todayCompleted: number
  todayPending: number
}

/** Cancelled projects and tasks are left out of every figure here. */
export function computeDashboardMetrics(
  projects: ReportProject[],
  tasks: ReportTask[],
  today: string
): DashboardMetrics {
  const activeProjects = projects.filter(isActiveProject)
  const activeTasks = tasks.filter(isActiveTask)

  return {
    totalProjects: activeProjects.length,
    totalTasks: activeTasks.length,
    completedProjects: activeProjects.filter((project) => project.status === 'completed').length,
    overdueTasks: activeTasks.filter((task) => isOverdue(task, today)).length,
    blockedTasks: activeTasks.filter((task) => task.status === 'blocked').length,
    timeExceeded: activeTasks.filter((task) => isExceeded(task.time_spent_hours, task.estimated_hours))
      .length,
    todayCompleted: activeTasks.filter(
      (task) => task.status === 'completed' && localDateOf(task.completed_at) === today
    ).length,
    todayPending: activeTasks.filter(
      (task) =>
        OPEN_STATUSES.includes(task.status) && task.due_date !== null && task.due_date <= today
    ).length,
  }
}

/** Counts items per status, including statuses with none. Cancelled is included so it can be shown apart. */
export function countByStatus<S extends string>(
  items: { status: S }[],
  statuses: readonly S[]
): Record<S, number> {
  const counts = Object.fromEntries(statuses.map((status) => [status, 0])) as Record<S, number>
  for (const item of items) counts[item.status] += 1
  return counts
}

export interface HoursTotals {
  estimated: number
  spent: number
}

export function sumHours(items: { estimated_hours: number; time_spent_hours: number }[]): HoursTotals {
  return items.reduce(
    (totals, item) => ({
      estimated: totals.estimated + item.estimated_hours,
      spent: totals.spent + item.time_spent_hours,
    }),
    { estimated: 0, spent: 0 }
  )
}

export interface ProjectSummary {
  project: ReportProject
  /** Task figures cover only the tasks the viewer can see, not necessarily the whole project. */
  taskCount: number
  openTasks: number
  completedTasks: number
  blockedTasks: number
  overdueTasks: number
  exceededTasks: number
  taskHours: HoursTotals
  projectExceeded: boolean
}

export function buildProjectSummaries(
  projects: ReportProject[],
  tasks: ReportTask[],
  today: string
): ProjectSummary[] {
  const activeTasks = tasks.filter(isActiveTask)

  return projects
    .filter(isActiveProject)
    .map((project) => {
      const own = activeTasks.filter((task) => task.project_id === project.id)
      return {
        project,
        taskCount: own.length,
        openTasks: own.filter((task) => OPEN_STATUSES.includes(task.status)).length,
        completedTasks: own.filter((task) => task.status === 'completed').length,
        blockedTasks: own.filter((task) => task.status === 'blocked').length,
        overdueTasks: own.filter((task) => isOverdue(task, today)).length,
        exceededTasks: own.filter((task) => isExceeded(task.time_spent_hours, task.estimated_hours))
          .length,
        taskHours: sumHours(own),
        projectExceeded: isExceeded(project.time_spent_hours, project.estimated_hours),
      }
    })
    .sort((a, b) => a.project.name.localeCompare(b.project.name))
}

export interface TaskSummary extends ReportTask {
  project_key: string
  project_name: string
  overdue: boolean
  exceeded: boolean
}

export function buildTaskSummaries(
  projects: ReportProject[],
  tasks: ReportTask[],
  today: string
): TaskSummary[] {
  const byId = new Map(projects.map((project) => [project.id, project]))

  return tasks
    .filter(isActiveTask)
    .map((task) => {
      const project = byId.get(task.project_id)
      return {
        ...task,
        project_key: project?.project_key ?? '',
        project_name: project?.name ?? 'Unknown project',
        overdue: isOverdue(task, today),
        exceeded: isExceeded(task.time_spent_hours, task.estimated_hours),
      }
    })
    .sort(
      (a, b) => a.project_name.localeCompare(b.project_name) || a.task_key.localeCompare(b.task_key)
    )
}
