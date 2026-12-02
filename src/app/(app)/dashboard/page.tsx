'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { ROLE_LABELS, useAppProfile } from '@/components/profile-context'
import { StatCard } from '@/components/report-ui'
import { useReportData } from '@/hooks/use-report-data'
import { computeDashboardMetrics } from '@/lib/report-metrics'

export default function DashboardPage() {
  const { fullName, role, isAdmin } = useAppProfile()
  const { state, retry } = useReportData()

  const metrics = useMemo(
    () =>
      state.status === 'ready'
        ? computeDashboardMetrics(state.projects, state.tasks, state.today)
        : null,
    [state]
  )

  const projectScope = isAdmin ? 'All projects' : 'Projects you belong to'
  const taskScope = isAdmin ? 'All tasks' : 'Tasks assigned to you'

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Welcome to VG Project Tracker</h1>
      <p className="mt-1 text-sm text-slate-600">
        Signed in as {fullName || 'Unnamed user'} ({ROLE_LABELS[role]}).
      </p>

      {state.status === 'loading' && (
        <p role="status" className="mt-8 text-sm text-slate-600">
          Loading your summary...
        </p>
      )}

      {state.status === 'error' && (
        <div role="alert" className="mt-8 max-w-lg rounded-lg border border-red-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-slate-900">We could not load the summary.</p>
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

      {metrics && (
        <>
          <section aria-label="Summary" className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Projects"
              value={metrics.totalProjects}
              note={`${projectScope}, excluding cancelled`}
            />
            <StatCard
              label="Total Tasks"
              value={metrics.totalTasks}
              note={`${taskScope}, excluding cancelled`}
            />
            <StatCard
              label="Completed Projects"
              value={metrics.completedProjects}
              note={projectScope}
            />
            <StatCard
              label="Overdue Tasks"
              value={metrics.overdueTasks}
              note="Past their due date and not completed"
              tone="danger"
            />
            <StatCard
              label="Blocked Tasks"
              value={metrics.blockedTasks}
              note={taskScope}
              tone="warning"
            />
            <StatCard
              label="Time Exceeded"
              value={metrics.timeExceeded}
              note="Tasks with more time spent than estimated"
              tone="danger"
            />
            <StatCard
              label="Today's Completed Tasks"
              value={metrics.todayCompleted}
              note="Tasks completed today"
            />
            <StatCard
              label="Today's Pending Tasks"
              value={metrics.todayPending}
              note="Open tasks due today or earlier"
              tone="warning"
            />
          </section>

          {metrics.totalProjects === 0 && metrics.totalTasks === 0 && (
            <p className="mt-6 text-sm text-slate-600">
              {isAdmin
                ? 'There are no projects or tasks yet.'
                : 'You are not assigned to any projects or tasks yet.'}
            </p>
          )}

          <p className="mt-6 text-sm">
            <Link href="/reports" className="font-medium text-blue-700 hover:underline">
              View detailed reports
            </Link>
          </p>
        </>
      )}
    </>
  )
}
