import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/lib/supabase/tasks'
import type { TaskPriority, TaskStatus } from '@/lib/supabase/types'

const STATUS_CLASSES: Record<TaskStatus, string> = {
  not_started: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-blue-100 text-blue-800',
  blocked: 'bg-amber-100 text-amber-800',
  completed: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
}

const PRIORITY_CLASSES: Record<TaskPriority, string> = {
  low: 'bg-slate-100 text-slate-700',
  medium: 'bg-blue-100 text-blue-800',
  high: 'bg-red-100 text-red-800',
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CLASSES[status] ?? ''}`}
    >
      {TASK_STATUS_LABELS[status] ?? status}
    </span>
  )
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${PRIORITY_CLASSES[priority] ?? ''}`}
    >
      {TASK_PRIORITY_LABELS[priority] ?? priority}
    </span>
  )
}
