'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ROLE_LABELS, useAppProfile } from '@/components/profile-context'
import { ProgressBar, StatusBadge } from '@/components/project-ui'
import { formatDate, formatHours } from '@/lib/format'
import { getProjectById } from '@/lib/supabase/projects'
import {
  addProjectMember,
  getAssignableUsers,
  getProjectMembers,
  removeProjectMember,
  type AssignableUser,
  type ProjectMember,
} from '@/lib/supabase/project-members'
import type { Project } from '@/lib/supabase/types'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'not_found' }
  | { status: 'ready'; project: Project; members: ProjectMember[]; candidates: AssignableUser[] }

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>()
  const id = Array.isArray(params.id) ? params.id[0] : params.id
  const { isAdmin } = useAppProfile()

  const [state, setState] = useState<State>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedUser, setSelectedUser] = useState('')
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    Promise.all([
      getProjectById(id),
      getProjectMembers(id),
      isAdmin ? getAssignableUsers() : Promise.resolve({ status: 'ok' as const, data: [] }),
    ])
      .then(([projectResult, membersResult, candidatesResult]) => {
        if (cancelled) return
        if (projectResult.status === 'not_found') {
          setState({ status: 'not_found' })
        } else if (
          projectResult.status === 'error' ||
          membersResult.status === 'error' ||
          candidatesResult.status === 'error'
        ) {
          setState({ status: 'error' })
        } else {
          setState({
            status: 'ready',
            project: projectResult.project,
            members: membersResult.data,
            candidates: candidatesResult.data,
          })
        }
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

  async function handleAdd() {
    if (!selectedUser) {
      setActionError('Choose a team member to add.')
      return
    }
    setBusy(true)
    setActionError(null)
    const result = await addProjectMember(id, selectedUser)
    if (result.status === 'ok') {
      setSelectedUser('')
      setReloadKey((key) => key + 1)
    } else {
      setActionError(result.message)
    }
    setBusy(false)
  }

  async function handleRemove(userId: string) {
    setBusy(true)
    setActionError(null)
    const result = await removeProjectMember(id, userId)
    if (result.status === 'ok') {
      setConfirmRemoveId(null)
      setReloadKey((key) => key + 1)
    } else {
      setActionError(result.message)
    }
    setBusy(false)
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
        <p className="mt-2 text-sm text-slate-600">
          This project does not exist, or you are not assigned to it.
        </p>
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
    )
  }

  const { project, members, candidates } = state
  const memberIds = new Set(members.map((m) => m.user_id))
  const available = candidates.filter((c) => !memberIds.has(c.id))

  return (
    <div className="max-w-4xl">
      <Link href="/projects" className="text-sm font-medium text-blue-700 hover:underline">
        Back to projects
      </Link>

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
        <StatusBadge status={project.status} />
        {isAdmin && (
          <Link
            href={`/projects/${project.id}/edit`}
            className="ml-auto rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Edit project
          </Link>
        )}
      </div>
      <p className="mt-1 font-mono text-xs text-slate-600">{project.project_key}</p>
      {project.description && (
        <p className="mt-4 whitespace-pre-line text-sm text-slate-700">{project.description}</p>
      )}

      <dl className="mt-6 grid gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-600">Progress</dt>
          <dd className="mt-1">
            <ProgressBar value={project.progress} label="Project progress" />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-600">Start</dt>
          <dd className="mt-1 text-sm text-slate-900">{formatDate(project.start_date)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-600">End</dt>
          <dd className="mt-1 text-sm text-slate-900">{formatDate(project.end_date)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-600">Est. hours</dt>
          <dd className="mt-1 text-sm text-slate-900">{formatHours(project.estimated_hours)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-600">Time spent</dt>
          <dd className="mt-1 text-sm text-slate-900">{formatHours(project.time_spent_hours)}</dd>
        </div>
      </dl>

      <section aria-labelledby="team-heading" className="mt-8">
        <h2 id="team-heading" className="text-lg font-semibold text-slate-900">
          Team ({members.length})
        </h2>

        {actionError && (
          <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {actionError}
          </p>
        )}

        {isAdmin && (
          <div className="mt-4 flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="min-w-56 flex-1">
              <label htmlFor="member" className="block text-sm font-medium text-slate-700">
                Add a team member
              </label>
              <select
                id="member"
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
                disabled={busy || available.length === 0}
                className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30 disabled:bg-slate-100"
              >
                <option value="">
                  {available.length === 0 ? 'No more team members to add' : 'Select a person'}
                </option>
                {available.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.full_name || 'Unnamed user'}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleAdd()}
              disabled={busy || available.length === 0}
              className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-blue-400"
            >
              {busy ? 'Saving...' : 'Add to project'}
            </button>
          </div>
        )}

        {members.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">
            {isAdmin ? 'No one is assigned yet.' : 'No team members to show.'}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-sm">
            {members.map((member) => (
              <li key={member.user_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {member.full_name || 'Unnamed user'}
                  </p>
                  <p className="text-xs text-slate-600">
                    {ROLE_LABELS[member.role]} · Added {formatDate(member.added_at.slice(0, 10))}
                  </p>
                </div>
                {isAdmin &&
                  (confirmRemoveId === member.user_id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-700">Remove from project?</span>
                      <button
                        type="button"
                        onClick={() => void handleRemove(member.user_id)}
                        disabled={busy}
                        className="rounded-md bg-red-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        disabled={busy}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null)
                        setConfirmRemoveId(member.user_id)
                      }}
                      disabled={busy}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                    >
                      Remove
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
