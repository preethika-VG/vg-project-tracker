'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAppProfile } from '@/components/profile-context'
import TaskForm, { type TaskFormValues } from '@/components/task-form'
import { getProjects } from '@/lib/supabase/projects'
import { createTask } from '@/lib/supabase/tasks'
import type { Project } from '@/lib/supabase/types'

type ProjectsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; projects: Project[] }

export default function NewTaskPage() {
  const router = useRouter()
  const { isAdmin } = useAppProfile()

  const [projectsState, setProjectsState] = useState<ProjectsState>({ status: 'loading' })
  const [projectsReload, setProjectsReload] = useState(0)

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    getProjects()
      .then((result) => {
        if (cancelled) return
        if (result.status === 'ok') {
          // Cancelled projects are retired, so they are not offered for new work.
          setProjectsState({
            status: 'ready',
            projects: result.projects.filter((p) => p.status !== 'cancelled'),
          })
        } else {
          setProjectsState({ status: 'error' })
        }
      })
      .catch(() => {
        if (!cancelled) setProjectsState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin, projectsReload])

  // The database enforces this too; this screen is only a convenience.
  if (!isAdmin) {
    return (
      <div role="alert" className="max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Administrators only</h1>
        <p className="mt-2 text-sm text-slate-600">Only administrators can create tasks.</p>
        <Link href="/tasks" className="mt-4 inline-block text-sm font-semibold text-blue-700 hover:underline">
          Back to tasks
        </Link>
      </div>
    )
  }

  async function handleCreate(values: TaskFormValues) {
    // Status and progress are not sent: new tasks start Not started at 0%.
    const result = await createTask(
      {
        project_id: values.project_id,
        title: values.title,
        description: values.description,
        priority: values.priority,
        due_date: values.due_date,
        estimated_hours: values.estimated_hours,
      },
      values.assignee_ids
    )
    if (result.status === 'ok') {
      router.push('/tasks')
      return { status: 'ok' as const }
    }
    return result
  }

  return (
    <div className="max-w-2xl">
      <Link href="/tasks" className="text-sm font-medium text-blue-700 hover:underline">
        Back to tasks
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">New task</h1>
      <p className="mt-1 text-sm text-slate-600">
        A task key (for example TSK-0001) is assigned automatically when you save. New tasks start
        as Not started at 0% progress.
      </p>

      {projectsState.status === 'loading' && (
        <p role="status" className="mt-6 text-sm text-slate-600">
          Loading projects...
        </p>
      )}

      {projectsState.status === 'error' && (
        <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-slate-900">We could not load projects.</p>
          <button
            type="button"
            onClick={() => {
              setProjectsState({ status: 'loading' })
              setProjectsReload((key) => key + 1)
            }}
            className="mt-4 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Try again
          </button>
        </div>
      )}

      {projectsState.status === 'ready' && projectsState.projects.length === 0 && (
        <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-900">No projects available</p>
          <p className="mt-1 text-sm text-slate-600">Create a project before adding tasks.</p>
          <Link href="/projects/new" className="mt-3 inline-block text-sm font-semibold text-blue-700 hover:underline">
            New project
          </Link>
        </div>
      )}

      {projectsState.status === 'ready' && projectsState.projects.length > 0 && (
        <TaskForm
          projects={projectsState.projects}
          submitLabel="Create task"
          submittingLabel="Creating..."
          cancelHref="/tasks"
          onSubmit={handleCreate}
        />
      )}
    </div>
  )
}
