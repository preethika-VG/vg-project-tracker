'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { getProjectMembers, type ProjectMember } from '@/lib/supabase/project-members'
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
} from '@/lib/supabase/tasks'
import type { Project, Task, TaskPriority, TaskStatus } from '@/lib/supabase/types'

const MAX_HOURS = 999999.99
const PRIORITIES = Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[]

export interface TaskFormValues {
  project_id: string
  title: string
  description: string | null
  priority: TaskPriority
  due_date: string | null
  estimated_hours: number
  status: TaskStatus
  progress: number
  assignee_ids: string[]
}

export type TaskFormSubmitResult = { status: 'ok' } | { status: 'error'; message: string }

interface FieldErrors {
  project?: string
  title?: string
  estimated_hours?: string
  progress?: string
}

// Members are tied to the project they were loaded for, so a stale response is never shown.
type MembersState =
  | { projectId: string; status: 'error' }
  | { projectId: string; status: 'ready'; members: ProjectMember[] }

interface TaskFormProps {
  /** Existing task when editing; omit when creating. */
  task?: Task
  /** Editing: the fixed project, shown read-only. */
  projectLabel?: string
  /** Creating: the projects the admin can choose from. */
  projects?: Project[]
  initialAssigneeIds?: string[]
  submitLabel: string
  submittingLabel: string
  cancelHref: string
  onSubmit: (values: TaskFormValues) => Promise<TaskFormSubmitResult>
}

const inputClass =
  'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30 disabled:bg-slate-100'

export default function TaskForm({
  task,
  projectLabel,
  projects = [],
  initialAssigneeIds = [],
  submitLabel,
  submittingLabel,
  cancelHref,
  onSubmit,
}: TaskFormProps) {
  const isEdit = task !== undefined

  const [projectId, setProjectId] = useState(task?.project_id ?? '')
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium')
  const [dueDate, setDueDate] = useState(task?.due_date ?? '')
  const [estimatedHours, setEstimatedHours] = useState(
    task ? String(task.estimated_hours) : ''
  )
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'not_started')
  const [progress, setProgress] = useState(task ? String(task.progress) : '0')
  const [assigneeIds, setAssigneeIds] = useState<string[]>(initialAssigneeIds)
  const [membersState, setMembersState] = useState<MembersState | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!projectId) return
    let cancelled = false
    getProjectMembers(projectId)
      .then((result) => {
        if (cancelled) return
        setMembersState(
          result.status === 'ok'
            ? { projectId, status: 'ready', members: result.data }
            : { projectId, status: 'error' }
        )
      })
      .catch(() => {
        if (!cancelled) setMembersState({ projectId, status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [projectId])

  function handleProjectChange(value: string) {
    setProjectId(value)
    setAssigneeIds([])
  }

  function handleStatusChange(value: TaskStatus) {
    setStatus(value)
    // A completed task must be at 100%, so fill it in for the admin.
    if (value === 'completed') setProgress('100')
  }

  function toggleAssignee(userId: string) {
    setAssigneeIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId]
    )
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {}
    if (!projectId) errors.project = 'Choose a project.'

    const trimmed = title.trim()
    if (!trimmed) errors.title = 'Enter a task title.'
    else if (trimmed.length > 200) errors.title = 'Task title must be 200 characters or fewer.'

    if (estimatedHours.trim()) {
      const hours = Number(estimatedHours)
      if (!Number.isFinite(hours) || hours < 0) {
        errors.estimated_hours = 'Enter a number of hours that is 0 or more.'
      } else if (hours > MAX_HOURS) {
        errors.estimated_hours = 'Estimated hours is too large.'
      }
    }

    if (isEdit) {
      const value = Number(progress)
      if (!progress.trim() || !Number.isInteger(value) || value < 0 || value > 100) {
        errors.progress = 'Enter a whole number from 0 to 100.'
      } else if (status === 'completed' && value !== 100) {
        errors.progress = 'A completed task must be at 100% progress.'
      }
    }
    return errors
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const result = await onSubmit({
        project_id: projectId,
        title: title.trim(),
        description: description.trim() || null,
        priority,
        due_date: dueDate || null,
        estimated_hours: estimatedHours.trim() ? Number(estimatedHours) : 0,
        status,
        progress: isEdit ? Number(progress) : 0,
        assignee_ids: assigneeIds,
      })

      // On success the page navigates away, so the form stays disabled.
      if (result.status === 'ok') return
      setFormError(result.message)
    } catch {
      setFormError('Something went wrong. Check your connection and try again.')
    }
    setSubmitting(false)
  }

  const currentMembers =
    membersState && membersState.projectId === projectId ? membersState : null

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
        <div>
          <p className="block text-sm font-medium text-slate-700">Project</p>
          <p className="mt-1 text-sm text-slate-900">{projectLabel}</p>
          <p className="mt-1 text-xs text-slate-600">A task cannot be moved to another project.</p>
        </div>
      ) : (
        <div>
          <label htmlFor="project" className="block text-sm font-medium text-slate-700">
            Project <span className="text-red-700">*</span>
          </label>
          <select
            id="project"
            value={projectId}
            onChange={(e) => handleProjectChange(e.target.value)}
            disabled={submitting}
            aria-invalid={fieldErrors.project ? true : undefined}
            aria-describedby={fieldErrors.project ? 'project-error' : undefined}
            className={inputClass}
          >
            <option value="">Select a project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.project_key} - {project.name}
              </option>
            ))}
          </select>
          {fieldErrors.project && (
            <p id="project-error" className="mt-1 text-sm text-red-700">{fieldErrors.project}</p>
          )}
        </div>
      )}

      <div>
        <label htmlFor="title" className="block text-sm font-medium text-slate-700">
          Task title <span className="text-red-700">*</span>
        </label>
        <input
          id="title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={submitting}
          maxLength={200}
          aria-invalid={fieldErrors.title ? true : undefined}
          aria-describedby={fieldErrors.title ? 'title-error' : undefined}
          className={inputClass}
        />
        {fieldErrors.title && (
          <p id="title-error" className="mt-1 text-sm text-red-700">{fieldErrors.title}</p>
        )}
      </div>

      <div>
        <label htmlFor="description" className="block text-sm font-medium text-slate-700">
          Description
        </label>
        <textarea
          id="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={submitting}
          className={inputClass}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <label htmlFor="priority" className="block text-sm font-medium text-slate-700">
            Priority
          </label>
          <select
            id="priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            disabled={submitting}
            className={inputClass}
          >
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {TASK_PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="due_date" className="block text-sm font-medium text-slate-700">
            Due date
          </label>
          <input
            id="due_date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            disabled={submitting}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="estimated_hours" className="block text-sm font-medium text-slate-700">
            Estimated hours
          </label>
          <input
            id="estimated_hours"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={estimatedHours}
            onChange={(e) => setEstimatedHours(e.target.value)}
            disabled={submitting}
            aria-invalid={fieldErrors.estimated_hours ? true : undefined}
            aria-describedby={fieldErrors.estimated_hours ? 'hours-error' : undefined}
            className={inputClass}
          />
          {fieldErrors.estimated_hours && (
            <p id="hours-error" className="mt-1 text-sm text-red-700">{fieldErrors.estimated_hours}</p>
          )}
        </div>
      </div>

      {isEdit && (
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="status" className="block text-sm font-medium text-slate-700">
              Status
            </label>
            <select
              id="status"
              value={status}
              onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
              disabled={submitting}
              className={inputClass}
            >
              {TASK_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {TASK_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-600">
              Choose Cancelled to retire a task instead of deleting it.
            </p>
          </div>
          <div>
            <label htmlFor="progress" className="block text-sm font-medium text-slate-700">
              Progress (%)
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
      )}

      <fieldset>
        <legend className="block text-sm font-medium text-slate-700">Assign to</legend>
        {!projectId && (
          <p className="mt-1 text-sm text-slate-600">Choose a project to see its team.</p>
        )}
        {projectId && !currentMembers && (
          <p role="status" className="mt-1 text-sm text-slate-600">Loading team...</p>
        )}
        {currentMembers?.status === 'error' && (
          <p role="alert" className="mt-1 text-sm text-red-700">
            We could not load this project&apos;s team. Reload the page to try again.
          </p>
        )}
        {currentMembers?.status === 'ready' && currentMembers.members.length === 0 && (
          <p className="mt-1 text-sm text-slate-600">
            This project has no team members yet. You can save the task now, or{' '}
            <Link href={`/projects/${projectId}`} className="font-semibold text-blue-700 hover:underline">
              add members to the project
            </Link>{' '}
            first.
          </p>
        )}
        {currentMembers?.status === 'ready' && currentMembers.members.length > 0 && (
          <div className="mt-2 space-y-2">
            {currentMembers.members.map((member) => (
              <label key={member.user_id} className="flex items-center gap-2 text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={assigneeIds.includes(member.user_id)}
                  onChange={() => toggleAssignee(member.user_id)}
                  disabled={submitting}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                {member.full_name || 'Unnamed user'}
              </label>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-slate-600">
          Optional. Only people on the project can be assigned.
        </p>
      </fieldset>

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
