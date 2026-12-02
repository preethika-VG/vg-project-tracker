'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { formatDate } from '@/lib/format'
import {
  DAILY_UPDATE_STATUSES,
  earliestEditableDate,
  type AssignedTask,
} from '@/lib/supabase/daily-updates'
import { TASK_STATUS_LABELS } from '@/lib/supabase/tasks'
import type { DailyUpdate, DailyUpdateStatus } from '@/lib/supabase/types'

const MAX_TEXT = 2000

export interface DailyUpdateFormValues {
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

export type DailyUpdateSubmitResult = { status: 'ok' } | { status: 'error'; message: string }

interface FieldErrors {
  task?: string
  date?: string
  hours?: string
  completed_today?: string
  comments?: string
  issues_blockers?: string
  tomorrow_plan?: string
  progress?: string
}

interface DailyUpdateFormProps {
  /** Today as a local calendar date, supplied by the page. */
  today: string
  isAdmin: boolean
  /** Creating: the tasks assigned to the signed-in user. */
  tasks?: AssignedTask[]
  initialTaskId?: string
  /** Editing: the existing update and a label for its task. */
  update?: DailyUpdate
  taskLabel?: string
  submitLabel: string
  submittingLabel: string
  cancelHref: string
  onSubmit: (values: DailyUpdateFormValues) => Promise<DailyUpdateSubmitResult>
}

const inputClass =
  'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30 disabled:bg-slate-100'

export default function DailyUpdateForm({
  today,
  isAdmin,
  tasks = [],
  initialTaskId,
  update,
  taskLabel,
  submitLabel,
  submittingLabel,
  cancelHref,
  onSubmit,
}: DailyUpdateFormProps) {
  const isEdit = update !== undefined
  const initialTask = tasks.find((task) => task.id === initialTaskId)

  const [taskId, setTaskId] = useState(update?.task_id ?? initialTask?.id ?? '')
  const [date, setDate] = useState(update?.update_date ?? today)
  const [hours, setHours] = useState(update ? String(update.hours_spent) : '')
  const [completedToday, setCompletedToday] = useState(update?.completed_today ?? '')
  const [comments, setComments] = useState(update?.comments ?? '')
  const [issues, setIssues] = useState(update?.issues_blockers ?? '')
  const [plan, setPlan] = useState(update?.tomorrow_plan ?? '')
  const [status, setStatus] = useState<DailyUpdateStatus>(
    update?.task_status ?? initialTask?.status ?? 'in_progress'
  )
  const [progress, setProgress] = useState(
    update ? String(update.task_progress) : String(initialTask?.progress ?? 0)
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const earliest = earliestEditableDate(today)

  function handleTaskChange(value: string) {
    setTaskId(value)
    // Start from the task's current state, which the person then updates.
    const task = tasks.find((t) => t.id === value)
    if (task) {
      setStatus(task.status)
      setProgress(String(task.progress))
    }
  }

  function handleStatusChange(value: DailyUpdateStatus) {
    setStatus(value)
    // A completed task must be at 100%, so fill it in.
    if (value === 'completed') setProgress('100')
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {}

    if (!isEdit && !taskId) errors.task = 'Choose a task.'

    if (!isEdit) {
      if (!date) errors.date = 'Choose a date.'
      else if (date > today) errors.date = 'The date cannot be in the future.'
      else if (!isAdmin && date < earliest) {
        errors.date = `Choose a date from ${formatDate(earliest)} to today.`
      }
    }

    const hoursValue = Number(hours)
    if (!hours.trim()) {
      errors.hours = 'Enter the hours worked (0 if none).'
    } else if (!Number.isFinite(hoursValue) || hoursValue < 0 || hoursValue > 24) {
      errors.hours = 'Hours must be between 0 and 24.'
    } else if (Math.abs(hoursValue * 4 - Math.round(hoursValue * 4)) > 1e-9) {
      errors.hours = 'Enter hours in steps of 0.25 (for example 1.5 or 2.25).'
    }

    if (!completedToday.trim()) errors.completed_today = 'Describe what you completed today.'
    else if (completedToday.length > MAX_TEXT) {
      errors.completed_today = `Keep this to ${MAX_TEXT} characters or fewer.`
    }
    if (comments.length > MAX_TEXT) errors.comments = `Keep this to ${MAX_TEXT} characters or fewer.`
    if (issues.length > MAX_TEXT) {
      errors.issues_blockers = `Keep this to ${MAX_TEXT} characters or fewer.`
    }
    if (plan.length > MAX_TEXT) errors.tomorrow_plan = `Keep this to ${MAX_TEXT} characters or fewer.`

    const progressValue = Number(progress)
    if (!progress.trim() || !Number.isInteger(progressValue) || progressValue < 0 || progressValue > 100) {
      errors.progress = 'Enter a whole number from 0 to 100.'
    } else if (status === 'completed' && progressValue !== 100) {
      errors.progress = 'A completed task must be at 100% progress.'
    }

    return errors
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const task = tasks.find((t) => t.id === taskId)
    const projectId = update?.project_id ?? task?.project_id
    if (!projectId) {
      setFormError('The task could not be found. Reload the page and try again.')
      return
    }

    setSubmitting(true)
    try {
      const result = await onSubmit({
        task_id: update?.task_id ?? taskId,
        project_id: projectId,
        update_date: update?.update_date ?? date,
        hours_spent: Number(hours),
        completed_today: completedToday.trim(),
        comments: comments.trim() || null,
        issues_blockers: issues.trim() || null,
        tomorrow_plan: plan.trim() || null,
        task_status: status,
        task_progress: Number(progress),
      })

      // On success the page navigates away, so the form stays disabled.
      if (result.status === 'ok') return
      setFormError(result.message)
    } catch {
      setFormError('Something went wrong. Check your connection and try again.')
    }
    setSubmitting(false)
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mt-6 space-y-5 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
    >
      {formError && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {formError}
        </div>
      )}

      {isEdit ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="block text-sm font-medium text-slate-700">Task</p>
            <p className="mt-1 text-sm text-slate-900">{taskLabel}</p>
          </div>
          <div>
            <p className="block text-sm font-medium text-slate-700">Date</p>
            <p className="mt-1 text-sm text-slate-900">{formatDate(update.update_date)}</p>
          </div>
          <p className="text-xs text-slate-600 sm:col-span-2">
            The task and date of an update cannot be changed. To correct them, delete the update and
            add a new one.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="task" className="block text-sm font-medium text-slate-700">
              Task <span className="text-red-700">*</span>
            </label>
            <select
              id="task"
              value={taskId}
              onChange={(e) => handleTaskChange(e.target.value)}
              disabled={submitting}
              aria-invalid={fieldErrors.task ? true : undefined}
              aria-describedby={fieldErrors.task ? 'task-error' : undefined}
              className={inputClass}
            >
              <option value="">Select a task</option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.task_key} - {task.title} ({task.project_name})
                </option>
              ))}
            </select>
            {fieldErrors.task && (
              <p id="task-error" className="mt-1 text-sm text-red-700">{fieldErrors.task}</p>
            )}
          </div>
          <div>
            <label htmlFor="update_date" className="block text-sm font-medium text-slate-700">
              Date <span className="text-red-700">*</span>
            </label>
            <input
              id="update_date"
              type="date"
              value={date}
              min={isAdmin ? undefined : earliest}
              max={today}
              onChange={(e) => setDate(e.target.value)}
              disabled={submitting}
              aria-invalid={fieldErrors.date ? true : undefined}
              aria-describedby={fieldErrors.date ? 'date-error' : undefined}
              className={inputClass}
            />
            {fieldErrors.date && (
              <p id="date-error" className="mt-1 text-sm text-red-700">{fieldErrors.date}</p>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <label htmlFor="hours" className="block text-sm font-medium text-slate-700">
            Hours spent <span className="text-red-700">*</span>
          </label>
          <input
            id="hours"
            type="number"
            inputMode="decimal"
            min="0"
            max="24"
            step="0.25"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            disabled={submitting}
            aria-invalid={fieldErrors.hours ? true : undefined}
            aria-describedby={fieldErrors.hours ? 'hours-error' : undefined}
            className={inputClass}
          />
          {fieldErrors.hours && (
            <p id="hours-error" className="mt-1 text-sm text-red-700">{fieldErrors.hours}</p>
          )}
        </div>
        <div>
          <label htmlFor="status" className="block text-sm font-medium text-slate-700">
            Task status
          </label>
          <select
            id="status"
            value={status}
            onChange={(e) => handleStatusChange(e.target.value as DailyUpdateStatus)}
            disabled={submitting}
            className={inputClass}
          >
            {DAILY_UPDATE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {TASK_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="progress" className="block text-sm font-medium text-slate-700">
            Task progress (%)
          </label>
          <input
            id="progress"
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            step="1"
            value={progress}
            onChange={(e) => setProgress(e.target.value)}
            disabled={submitting}
            aria-invalid={fieldErrors.progress ? true : undefined}
            aria-describedby={fieldErrors.progress ? 'progress-error' : undefined}
            className={inputClass}
          />
          {fieldErrors.progress && (
            <p id="progress-error" className="mt-1 text-sm text-red-700">{fieldErrors.progress}</p>
          )}
        </div>
      </div>
      <p className="-mt-3 text-xs text-slate-600">
        Status and progress describe the task after your work today, and update the task if this is
        its most recent update.
      </p>

      <div>
        <label htmlFor="completed_today" className="block text-sm font-medium text-slate-700">
          What did you complete today? <span className="text-red-700">*</span>
        </label>
        <textarea
          id="completed_today"
          rows={4}
          value={completedToday}
          onChange={(e) => setCompletedToday(e.target.value)}
          disabled={submitting}
          aria-invalid={fieldErrors.completed_today ? true : undefined}
          aria-describedby={fieldErrors.completed_today ? 'completed-error' : undefined}
          className={inputClass}
        />
        {fieldErrors.completed_today && (
          <p id="completed-error" className="mt-1 text-sm text-red-700">{fieldErrors.completed_today}</p>
        )}
      </div>

      <div>
        <label htmlFor="comments" className="block text-sm font-medium text-slate-700">
          Comments
        </label>
        <textarea
          id="comments"
          rows={3}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          disabled={submitting}
          aria-invalid={fieldErrors.comments ? true : undefined}
          aria-describedby={fieldErrors.comments ? 'comments-error' : undefined}
          className={inputClass}
        />
        {fieldErrors.comments && (
          <p id="comments-error" className="mt-1 text-sm text-red-700">{fieldErrors.comments}</p>
        )}
      </div>

      <div>
        <label htmlFor="issues" className="block text-sm font-medium text-slate-700">
          Issues or blockers
        </label>
        <textarea
          id="issues"
          rows={3}
          value={issues}
          onChange={(e) => setIssues(e.target.value)}
          disabled={submitting}
          aria-invalid={fieldErrors.issues_blockers ? true : undefined}
          aria-describedby={fieldErrors.issues_blockers ? 'issues-error' : undefined}
          className={inputClass}
        />
        {fieldErrors.issues_blockers && (
          <p id="issues-error" className="mt-1 text-sm text-red-700">{fieldErrors.issues_blockers}</p>
        )}
      </div>

      <div>
        <label htmlFor="plan" className="block text-sm font-medium text-slate-700">
          Plan for tomorrow
        </label>
        <textarea
          id="plan"
          rows={3}
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
          disabled={submitting}
          aria-invalid={fieldErrors.tomorrow_plan ? true : undefined}
          aria-describedby={fieldErrors.tomorrow_plan ? 'plan-error' : undefined}
          className={inputClass}
        />
        {fieldErrors.tomorrow_plan && (
          <p id="plan-error" className="mt-1 text-sm text-red-700">{fieldErrors.tomorrow_plan}</p>
        )}
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-blue-400"
        >
          {submitting ? submittingLabel : submitLabel}
        </button>
        <Link
          href={cancelHref}
          className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          Cancel
        </Link>
      </div>
    </form>
  )
}
