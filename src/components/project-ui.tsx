import { PROJECT_STATUS_LABELS } from '@/lib/supabase/projects'
import type { ProjectStatus } from '@/lib/supabase/types'

const STATUS_CLASSES: Record<ProjectStatus, string> = {
  not_started: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-blue-100 text-blue-800',
  on_hold: 'bg-amber-100 text-amber-800',
  completed: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
}

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CLASSES[status] ?? ''}`}
    >
      {PROJECT_STATUS_LABELS[status] ?? status}
    </span>
  )
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        className="h-2 w-20 overflow-hidden rounded-full bg-slate-200"
      >
        <div className="h-full bg-blue-700" style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs text-slate-700">{value}%</span>
    </div>
  )
}
