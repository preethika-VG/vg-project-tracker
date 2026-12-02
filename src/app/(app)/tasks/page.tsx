'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAppProfile } from '@/components/profile-context'
import { ProgressBar } from '@/components/project-ui'
import { PriorityBadge, TaskStatusBadge } from '@/components/task-ui'
import { formatDate, formatHours } from '@/lib/format'
import { getTasks, TASK_STATUSES, TASK_STATUS_LABELS, type TaskListItem } from '@/lib/supabase/tasks'
import type { TaskStatus } from '@/lib/supabase/types'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; tasks: TaskListItem[]; today: string }

export default function TasksPage() {
  const { isAdmin, profile } = useAppProfile()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all')

  useEffect(() => {
    let cancelled = false
    getTasks()
      .then((result) => {
        if (cancelled) return
        if (result.status === 'ok') {
          // Local calendar date (YYYY-MM-DD), used to flag overdue tasks.
          const today = new Date().toLocaleDateString('en-CA')
          setState({ status: 'ready', tasks: result.tasks, today })
        } else {
          setState({ status: 'error' })
        }
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  function retry() {
    setState({ status: 'loading' })
    setReloadKey((key) => key + 1)
  }

  const visible =
    state.status === 'ready'
      ? state.tasks.filter((task) => statusFilter === 'all' || task.status === statusFilter)
      : []

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tasks</h1>
          <p className="mt-1 text-sm text-slate-600">
            {isAdmin ? 'All tasks across projects.' : 'Tasks assigned to you.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {state.status === 'ready' && state.tasks.length > 0 && (
          <>
            <label htmlFor="status-filter" className="text-sm text-slate-600">
              Status
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all')}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              <option value="all">All statuses</option>
              {TASK_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {TASK_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
            <p className="text-sm text-slate-600">
              {visible.length} {visible.length === 1 ? 'task' : 'tasks'}
            </p>
          </>
          )}
          {isAdmin && (
            <Link
              href="/tasks/new"
              className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              New task
            </Link>
          )}
        </div>
      </div>

      <div className="mt-6">
        {state.status === 'loading' && (
          <p role="status" className="text-sm text-slate-600">
            Loading tasks...
          </p>
        )}

        {state.status === 'error' && (
          <div role="alert" className="rounded-lg border border-red-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">We could not load tasks.</p>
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

        {state.status === 'ready' && state.tasks.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">No tasks yet</p>
            <p className="mt-1 text-sm text-slate-600">
              {isAdmin
                ? 'Tasks will appear here once they are created.'
                : 'No tasks are assigned to you yet.'}
            </p>
          </div>
        )}

        {state.status === 'ready' && state.tasks.length > 0 && visible.length === 0 && (
          <p className="text-sm text-slate-600">No tasks match this status.</p>
        )}

        {state.status === 'ready' && visible.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Key</th>
                  <th scope="col" className="px-4 py-3">Task</th>
                  <th scope="col" className="px-4 py-3">Project</th>
                  <th scope="col" className="px-4 py-3">Assigned to</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Priority</th>
                  <th scope="col" className="px-4 py-3">Progress</th>
                  <th scope="col" className="px-4 py-3">Due</th>
                  <th scope="col" className="px-4 py-3 text-right">Est. hours</th>
                  <th scope="col" className="px-4 py-3 text-right">Time spent</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((task) => {
                  const overdue =
                    task.due_date !== null &&
                    task.due_date < state.today &&
                    task.status !== 'completed' &&
                    task.status !== 'cancelled'
                  return (
                    <tr key={task.id}>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {task.task_key}
                      </td>
                      <td className="min-w-56 px-4 py-3">
                        <p className="font-medium text-slate-900">{task.title}</p>
                        {task.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                            {task.description}
                          </p>
                        )}
                      </td>
                      <td className="min-w-40 px-4 py-3">
                        <Link
                          href={`/projects/${task.project_id}`}
                          className="text-blue-700 hover:underline"
                        >
                          {task.project_name}
                        </Link>
                        <p className="font-mono text-xs text-slate-600">{task.project_key}</p>
                      </td>
                      <td className="min-w-40 px-4 py-3 text-slate-700">
                        {task.assignees.length > 0 ? task.assignees.join(', ') : 'Unassigned'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <TaskStatusBadge status={task.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td className="min-w-36 px-4 py-3">
                        <ProgressBar value={task.progress} label={`${task.title} progress`} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {formatDate(task.due_date)}
                        {overdue && <span className="ml-2 text-xs font-semibold text-red-700">Overdue</span>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                        {formatHours(task.estimated_hours)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                        {formatHours(task.time_spent_hours)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex gap-3">
                          {isAdmin && (
                            <Link
                              href={`/tasks/${task.id}/edit`}
                              className="font-medium text-blue-700 hover:underline"
                            >
                              Edit
                            </Link>
                          )}
                          {task.status !== 'cancelled' && task.assignee_ids.includes(profile.id) && (
                            <Link
                              href={`/daily-updates/new?task=${task.id}`}
                              className="font-medium text-blue-700 hover:underline"
                            >
                              Add update
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
