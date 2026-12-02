'use client'

import { Fragment, useEffect, useState } from 'react'
import Link from 'next/link'
import { useAppProfile } from '@/components/profile-context'
import { ProgressBar } from '@/components/project-ui'
import { TaskStatusBadge } from '@/components/task-ui'
import { formatDate, formatHours } from '@/lib/format'
import {
  addDays,
  deleteDailyUpdate,
  earliestEditableDate,
  getDailyUpdates,
  todayLocal,
  type DailyUpdateListItem,
  type PersonOption,
} from '@/lib/supabase/daily-updates'

type Loaded =
  | { key: string; status: 'error' }
  | {
      key: string
      status: 'ready'
      updates: DailyUpdateListItem[]
      people: PersonOption[]
      truncated: boolean
    }

const filterInputClass =
  'mt-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30'

export default function DailyUpdatesPage() {
  const { isAdmin, profile } = useAppProfile()
  const viewerId = profile.id

  const [today] = useState(() => todayLocal())
  const [from, setFrom] = useState(() => addDays(todayLocal(), -29))
  const [to, setTo] = useState(() => todayLocal())
  const [person, setPerson] = useState('all')
  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // Results belong to the filters they were loaded for, so stale results are never shown.
  const filterKey = `${from}|${to}|${person}|${reloadKey}`
  const current = loaded && loaded.key === filterKey ? loaded : null
  const rangeInvalid = Boolean(from && to && from > to)

  useEffect(() => {
    if (from && to && from > to) return
    let cancelled = false

    getDailyUpdates(
      {
        fromDate: from || null,
        toDate: to || null,
        userId: person === 'all' ? null : person,
      },
      { id: viewerId, isAdmin }
    )
      .then((result) => {
        if (cancelled) return
        setLoaded(
          result.status === 'ok'
            ? {
                key: filterKey,
                status: 'ready',
                updates: result.updates,
                people: result.people,
                truncated: result.truncated,
              }
            : { key: filterKey, status: 'error' }
        )
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: filterKey, status: 'error' })
      })

    return () => {
      cancelled = true
    }
  }, [from, to, person, filterKey, viewerId, isAdmin])

  async function handleDelete(id: string) {
    setBusy(true)
    setActionError(null)
    const result = await deleteDailyUpdate(id)
    if (result.status === 'ok') {
      setConfirmDeleteId(null)
      setReloadKey((key) => key + 1)
    } else {
      setActionError(result.message)
    }
    setBusy(false)
  }

  const earliest = earliestEditableDate(today)
  // Admins have a Person column and no Actions column; team members the reverse.
  const columnCount = 7

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daily Updates</h1>
          <p className="mt-1 text-sm text-slate-600">
            {isAdmin
              ? 'Daily updates from the team. Administrators can view all updates but cannot edit or delete them.'
              : 'Your daily updates. You can add or change updates for today and the previous six days.'}
          </p>
        </div>
        <Link
          href="/daily-updates/new"
          className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Add update
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="from" className="block text-xs font-medium text-slate-600">From</label>
          <input
            id="from"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
            className={filterInputClass}
          />
        </div>
        <div>
          <label htmlFor="to" className="block text-xs font-medium text-slate-600">To</label>
          <input
            id="to"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
            className={filterInputClass}
          />
        </div>
        {isAdmin && (
          <div>
            <label htmlFor="person" className="block text-xs font-medium text-slate-600">Person</label>
            <select
              id="person"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              className={filterInputClass}
            >
              <option value="all">Everyone</option>
              {current?.status === 'ready' &&
                current.people.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
            </select>
          </div>
        )}
        {current?.status === 'ready' && (
          <p className="pb-2 text-sm text-slate-600">
            {current.updates.length} {current.updates.length === 1 ? 'update' : 'updates'}
          </p>
        )}
      </div>

      {rangeInvalid && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          The start date must not be after the end date.
        </p>
      )}

      {actionError && (
        <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {actionError}
        </p>
      )}

      <div className="mt-4">
        {!rangeInvalid && !current && (
          <p role="status" className="text-sm text-slate-600">
            Loading updates...
          </p>
        )}

        {current?.status === 'error' && (
          <div role="alert" className="rounded-lg border border-red-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">We could not load daily updates.</p>
            <p className="mt-1 text-sm text-slate-600">
              Please try again. If the problem continues, contact your administrator.
            </p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-4 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Try again
            </button>
          </div>
        )}

        {current?.status === 'ready' && current.truncated && (
          <p className="mb-3 text-sm text-amber-800">
            Only the most recent {current.updates.length} updates are shown. Narrow the date range to
            see the rest.
          </p>
        )}

        {current?.status === 'ready' && current.updates.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">No updates in this period</p>
            <p className="mt-1 text-sm text-slate-600">
              {isAdmin
                ? 'No daily updates match these filters.'
                : 'Add an update for a task assigned to you.'}
            </p>
          </div>
        )}

        {current?.status === 'ready' && current.updates.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Date</th>
                  {isAdmin && <th scope="col" className="px-4 py-3">Person</th>}
                  <th scope="col" className="px-4 py-3">Task</th>
                  <th scope="col" className="px-4 py-3 text-right">Hours</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Progress</th>
                  <th scope="col" className="px-4 py-3">Details</th>
                  {!isAdmin && <th scope="col" className="px-4 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {current.updates.map((update) => {
                  const own = update.user_id === profile.id
                  // Hint only: the database decides. Admins have a read-only view.
                  const editable = !isAdmin && own && update.update_date >= earliest
                  const expanded = expandedId === update.id
                  return (
                    <Fragment key={update.id}>
                      <tr>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {formatDate(update.update_date)}
                        </td>
                        {isAdmin && (
                          <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                            {update.author_name}
                          </td>
                        )}
                        <td className="min-w-48 px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {update.task_key && (
                              <span className="mr-2 font-mono text-xs text-slate-600">
                                {update.task_key}
                              </span>
                            )}
                            {update.task_title}
                          </p>
                          <p className="text-xs text-slate-600">{update.project_name}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                          {formatHours(update.hours_spent)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <TaskStatusBadge status={update.task_status} />
                        </td>
                        <td className="min-w-36 px-4 py-3">
                          <ProgressBar
                            value={update.task_progress}
                            label={`${update.task_title} progress`}
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : update.id)}
                            aria-expanded={expanded}
                            className="font-medium text-blue-700 hover:underline"
                          >
                            {expanded ? 'Hide' : 'Show'}
                          </button>
                        </td>
                        {!isAdmin && (
                        <td className="whitespace-nowrap px-4 py-3">
                          {editable &&
                            (confirmDeleteId === update.id ? (
                              <div className="flex items-center gap-2">
                                <span className="text-slate-700">Delete this update?</span>
                                <button
                                  type="button"
                                  onClick={() => void handleDelete(update.id)}
                                  disabled={busy}
                                  className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  disabled={busy}
                                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="flex gap-3">
                                <Link
                                  href={`/daily-updates/${update.id}/edit`}
                                  className="font-medium text-blue-700 hover:underline"
                                >
                                  Edit
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionError(null)
                                    setConfirmDeleteId(update.id)
                                  }}
                                  disabled={busy}
                                  className="font-medium text-red-700 hover:underline disabled:opacity-60"
                                >
                                  Delete
                                </button>
                              </div>
                            ))}
                        </td>
                        )}
                      </tr>
                      {expanded && (
                        <tr className="bg-slate-50">
                          <td colSpan={columnCount} className="px-4 py-4">
                            <dl className="grid gap-4 sm:grid-cols-2">
                              <div className="sm:col-span-2">
                                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                                  Completed today
                                </dt>
                                <dd className="mt-1 whitespace-pre-line text-slate-900">
                                  {update.completed_today}
                                </dd>
                              </div>
                              {update.comments && (
                                <div>
                                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                                    Comments
                                  </dt>
                                  <dd className="mt-1 whitespace-pre-line text-slate-900">
                                    {update.comments}
                                  </dd>
                                </div>
                              )}
                              {update.issues_blockers && (
                                <div>
                                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                                    Issues / blockers
                                  </dt>
                                  <dd className="mt-1 whitespace-pre-line text-slate-900">
                                    {update.issues_blockers}
                                  </dd>
                                </div>
                              )}
                              {update.tomorrow_plan && (
                                <div>
                                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                                    Plan for tomorrow
                                  </dt>
                                  <dd className="mt-1 whitespace-pre-line text-slate-900">
                                    {update.tomorrow_plan}
                                  </dd>
                                </div>
                              )}
                            </dl>
                          </td>
                        </tr>
                      )}
                    </Fragment>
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
