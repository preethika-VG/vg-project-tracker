'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useAppProfile } from '@/components/profile-context'
import ProjectForm, { type ProjectFormValues } from '@/components/project-form'
import { getProjectById, updateProject } from '@/lib/supabase/projects'
import type { Project } from '@/lib/supabase/types'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'not_found' }
  | { status: 'ready'; project: Project }

export default function EditProjectPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = Array.isArray(params.id) ? params.id[0] : params.id
  const { isAdmin } = useAppProfile()

  const [state, setState] = useState<State>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    // Non-admins never load the project for editing.
    if (!isAdmin) return
    let cancelled = false

    getProjectById(id)
      .then((result) => {
        if (cancelled) return
        if (result.status === 'ok') setState({ status: 'ready', project: result.project })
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

  function retry() {
    setState({ status: 'loading' })
    setReloadKey((key) => key + 1)
  }

  // The database enforces this too; this screen is only a convenience.
  if (!isAdmin) {
    return (
      <div role="alert" className="max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Administrators only</h1>
        <p className="mt-2 text-sm text-slate-600">Only administrators can edit projects.</p>
        <Link href={`/projects/${id}`} className="mt-4 inline-block text-sm font-semibold text-blue-700 hover:underline">
          Back to project
        </Link>
      </div>
    )
  }

  if (state.status === 'loading') {
    return (
      <p role="status" className="text-sm text-slate-600">
        Loading project...
      </p>
    )
  }

  if (state.status === 'not_found') {
    return (
      <div className="max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Project not found</h1>
        <Link href="/projects" className="mt-4 inline-block text-sm font-semibold text-blue-700 hover:underline">
          Back to projects
        </Link>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div role="alert" className="max-w-lg rounded-lg border border-red-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-slate-900">We could not load this project.</p>
        <button
          type="button"
          onClick={retry}
          className="mt-4 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Try again
        </button>
      </div>
    )
  }

  const { project } = state

  async function handleSave(values: ProjectFormValues) {
    const result = await updateProject(project.id, values)
    if (result.status === 'ok') {
      router.push(`/projects/${project.id}`)
    }
    return result
  }

  return (
    <div className="max-w-2xl">
      <Link href={`/projects/${project.id}`} className="text-sm font-medium text-blue-700 hover:underline">
        Back to project
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Edit project</h1>
      <p className="mt-1 font-mono text-xs text-slate-600">{project.project_key}</p>

      <ProjectForm
        project={project}
        submitLabel="Save changes"
        submittingLabel="Saving..."
        cancelHref={`/projects/${project.id}`}
        onSubmit={handleSave}
      />
    </div>
  )
}
