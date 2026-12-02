'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS } from '@/lib/supabase/projects'
import type { Project, ProjectStatus } from '@/lib/supabase/types'

const MAX_HOURS = 999999.99

export interface ProjectFormValues {
  name: string
  description: string | null
  start_date: string | null
  end_date: string | null
  estimated_hours: number
  status: ProjectStatus
  progress: number
}

export type FormSubmitResult = { status: 'ok' } | { status: 'error'; message: string }

interface FieldErrors {
  name?: string
  end_date?: string
  estimated_hours?: string
  progress?: string
}

interface ProjectFormProps {
  /** Existing project when editing; omit when creating. */
  project?: Project
  submitLabel: string
  submittingLabel: string
  cancelHref: string
  onSubmit: (values: ProjectFormValues) => Promise<FormSubmitResult>
}

const inputClass =
  'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30 disabled:bg-slate-100'

export default function ProjectForm({
  project,
  submitLabel,
  submittingLabel,
  cancelHref,
  onSubmit,
}: ProjectFormProps) {
  const isEdit = project !== undefined

  const [name, setName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [startDate, setStartDate] = useState(project?.start_date ?? '')
  const [endDate, setEndDate] = useState(project?.end_date ?? '')
  const [estimatedHours, setEstimatedHours] = useState(
    project ? String(project.estimated_hours) : ''
  )
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'not_started')
  const [progress, setProgress] = useState(project ? String(project.progress) : '0')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function validate(): FieldErrors {
    const errors: FieldErrors = {}
    const trimmed = name.trim()
    if (!trimmed) errors.name = 'Enter a project name.'
    else if (trimmed.length > 200) errors.name = 'Project name must be 200 characters or fewer.'

    if (startDate && endDate && endDate < startDate) {
      errors.end_date = 'End date cannot be before the start date.'
    }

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
        name: name.trim(),
        description: description.trim() || null,
        start_date: startDate || null,
        end_date: endDate || null,
        estimated_hours: estimatedHours.trim() ? Number(estimatedHours) : 0,
        status,
        progress: isEdit ? Number(progress) : 0,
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

      <div>
        <label htmlFor="name" className="block text-sm font-medium text-slate-700">
          Project name <span className="text-red-700">*</span>
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={submitting}
          maxLength={200}
          aria-invalid={fieldErrors.name ? true : undefined}
          aria-describedby={fieldErrors.name ? 'name-error' : undefined}
          className={inputClass}
        />
        {fieldErrors.name && (
          <p id="name-error" className="mt-1 text-sm text-red-700">{fieldErrors.name}</p>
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

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="start_date" className="block text-sm font-medium text-slate-700">
            Start date
          </label>
          <input
            id="start_date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            disabled={submitting}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="end_date" className="block text-sm font-medium text-slate-700">
            End date
          </label>
          <input
            id="end_date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            disabled={submitting}
            aria-invalid={fieldErrors.end_date ? true : undefined}
            aria-describedby={fieldErrors.end_date ? 'end-date-error' : undefined}
            className={inputClass}
          />
          {fieldErrors.end_date && (
            <p id="end-date-error" className="mt-1 text-sm text-red-700">{fieldErrors.end_date}</p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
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
        <div>
          <label htmlFor="status" className="block text-sm font-medium text-slate-700">
            Status
          </label>
          <select
            id="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            disabled={submitting}
            className={inputClass}
          >
            {PROJECT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {PROJECT_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
          {isEdit && (
            <p className="mt-1 text-xs text-slate-600">
              Choose Cancelled to retire a project instead of deleting it.
            </p>
          )}
        </div>
      </div>

      {isEdit && (
        <div className="sm:w-1/2 sm:pr-2.5">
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
      )}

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
