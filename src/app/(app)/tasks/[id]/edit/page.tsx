'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useAppProfile } from '@/components/profile-context'
import TaskForm, { type TaskFormValues } from '@/components/task-form'
import { getTaskById, updateTask, type TaskDetail } from '@/lib/supabase/tasks'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'not_found' }
  | { status: 'ready'; detail: TaskDetail }

export default function EditTaskPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = Array.isArray(params.id) ? params.id[0] : params.id
  const { isAdmin } = useAppProfile()

  const [state, setState] = useState<State>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    // Non-admins never load the task for editing.
    if (!isAdmin) return
    let cancelled = false

    getTaskById(id)
      .then((result) => {
        if (cancelled) return
        if (result.status === 'ok') setState({ status: 'ready', detail: result.detail })
        else if (result.status === 'not_found') setState({ status: 'not_found' })
        else setState({ status: 'error' })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })

    return () => {
      cancelled = true
    }
  }, [id, isAdmin, reloadKey])

  // The database enforces this too; this screen is only a convenience.
  if (!isAdmin) {
    return (
      <div role="alert" className="max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Administrators only</h1>
        <p className="mt-2 text-sm text-slate-600">Only administrators can edit tasks.</p>
        <Link href="/tasks" className="mt-4 inline-block text-sm font-semibold text-blue-700 hover:underline">
          Back to tasks
        </Link>
      </div>
    )
  }

  if (state.status === 'loading') {
    return (
      <p role="status" className="text-sm text-slate-600">
        Loading task...
      </p>
    )
  }

  if (state.status === 'not_found') {
    return (
      <div className="max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Task not found</h1>
        <Link href="/tasks" className="mt-4 inline-block text-sm font-semibold text-blue-700 hover:underline">
          Back to tasks
        </Link>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div role="alert" className="max-w-lg rounded-lg border border-red-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-slate-900">We could not load this task.</p>
        <button
          type="button"
          onClick={() => {
            setState({ status: 'loading' })
            setReloadKey((key) => key + 1)
          }}
          className="mt-4 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Try again
        </button>
      </div>
    )
  }

  const { detail } = state
  const { task } = detail

  async function handleSave(values: TaskFormValues) {
    const before = new Set(detail.assignee_ids)
    const after = new Set(values.assignee_ids)
    const addIds = values.assignee_ids.filter((userId) => !before.has(userId))
    const removeIds = detail.assignee_ids.filter((userId) => !after.has(userId))

    const result = await updateTask(
      task.id,
      task.project_id,
      {
        title: values.title,
        description: values.description,
        priority: values.priority,
        due_date: values.due_date,
        estimated_hours: values.estimated_hours,
        status: values.status,
        progress: values.progress,
      },
      addIds,
      removeIds
    )
    if (result.status === 'ok') {
      router.push('/tasks')
    }
    return result
  }

  return (
    <div className="max-w-2xl">
      <Link href="/tasks" className="text-sm font-medium text-blue-700 hover:underline">
        Back to tasks
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Edit task</h1>
      <p className="mt-1 font-mono text-xs text-slate-600">{task.task_key}</p>

      <TaskForm
        task={task}
        projectLabel={`${detail.project_key} - ${detail.project_name}`}
        initialAssigneeIds={detail.assignee_ids}
        submitLabel="Save changes"
        submittingLabel="Saving..."
        cancelHref="/tasks"
        onSubmit={handleSave}
      />
    </div>
  )
}
