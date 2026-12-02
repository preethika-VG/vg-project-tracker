'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAppProfile } from '@/components/profile-context'
import { ProgressBar, StatusBadge } from '@/components/project-ui'
import { formatDate, formatHours } from '@/lib/format'
import { getProjects } from '@/lib/supabase/projects'
import type { Project } from '@/lib/supabase/types'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; projects: Project[] }

export default function ProjectsPage() {
  const { isAdmin } = useAppProfile()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    getProjects().then((result) => {
      if (cancelled) return
      setState(
        result.status === 'ok'
          ? { status: 'ready', projects: result.projects }
          : { status: 'error', message: result.message }
      )
    })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  function retry() {
    setState({ status: 'loading' })
    setReloadKey((key) => key + 1)
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-600">
            {isAdmin ? 'All projects in VG Project Tracker.' : 'Projects assigned to you.'}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {state.status === 'ready' && (
            <p className="text-sm text-slate-600">
              {state.projects.length} {state.projects.length === 1 ? 'project' : 'projects'}
            </p>
          )}
          {isAdmin && (
            <Link
              href="/projects/new"
              className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              New project
            </Link>
          )}
        </div>
      </div>

      <div className="mt-6">
        {state.status === 'loading' && (
          <p role="status" className="text-sm text-slate-600">
            Loading projects...
          </p>
        )}

        {state.status === 'error' && (
          <div role="alert" className="rounded-lg border border-red-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">We could not load projects.</p>
            <p className="mt-1 text-sm text-slate-600">
              Please try again. If the problem continues, contact your administrator.
            </p>
            <button
              type="button"
              onClick={retry}
              className="mt-4 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Try again
            </button>
          </div>
        )}

        {state.status === 'ready' && state.projects.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">No projects yet</p>
            <p className="mt-1 text-sm text-slate-600">
              {isAdmin
                ? 'Projects you create will appear here.'
                : 'You have not been assigned to any projects yet. Your administrator can add you.'}
            </p>
          </div>
        )}

        {state.status === 'ready' && state.projects.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Key</th>
                  <th scope="col" className="px-4 py-3">Project</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Progress</th>
                  <th scope="col" className="px-4 py-3">Start</th>
                  <th scope="col" className="px-4 py-3">End</th>
                  <th scope="col" className="px-4 py-3 text-right">Est. hours</th>
                  <th scope="col" className="px-4 py-3 text-right">Time spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.projects.map((project) => (
                  <tr key={project.id}>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                      {project.project_key}
                    </td>
                    <td className="min-w-56 px-4 py-3">
                      <Link
                        href={`/projects/${project.id}`}
                        className="font-medium text-blue-700 hover:underline"
                      >
                        {project.name}
                      </Link>
                      {project.description && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                          {project.description}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={project.status} />
                    </td>
                    <td className="min-w-36 px-4 py-3">
                      <ProgressBar value={project.progress} label={`${project.name} progress`} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {formatDate(project.start_date)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {formatDate(project.end_date)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                      {formatHours(project.estimated_hours)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                      {formatHours(project.time_spent_hours)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
