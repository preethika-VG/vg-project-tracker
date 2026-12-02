export type UserRole = 'admin' | 'team_member'

export interface Profile {
  id: string
  full_name: string
  role: UserRole
  created_at: string
  updated_at: string
}

export type ProjectStatus =
  | 'not_started'
  | 'in_progress'
  | 'on_hold'
  | 'completed'
  | 'cancelled'

export interface Project {
  id: string
  project_key: string
  name: string
  description: string | null
  start_date: string | null
  end_date: string | null
  progress: number
  status: ProjectStatus
  estimated_hours: number
  time_spent_hours: number
  created_by: string | null
  created_at: string
  updated_at: string
}

export type TaskStatus = 'not_started' | 'in_progress' | 'blocked' | 'completed' | 'cancelled'

export type TaskPriority = 'low' | 'medium' | 'high'

export interface Task {
  id: string
  task_key: string
  project_id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  due_date: string | null
  progress: number
  estimated_hours: number
  time_spent_hours: number
  completed_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

/** Statuses a daily update may report. Cancelling a task is an Admin-only action. */
export type DailyUpdateStatus = Exclude<TaskStatus, 'cancelled'>

export interface DailyUpdate {
  id: string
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
  created_at: string
  updated_at: string
}