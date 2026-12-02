'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useAppProfile } from '@/components/profile-context'
import { ProgressBar, StatusBadge } from '@/components/project-ui'
import { BreakdownRow, HoursBar } from '@/components/report-ui'
import { TaskStatusBadge } from '@/components/task-ui'
import { useReportData } from '@/hooks/use-report-data'
import { formatDate, formatHours } from '@/lib/format'
import {
  buildProjectSummaries,
  buildTaskSummaries,
  countByStatus,
  isActiveProject,
  isActiveTask,
  sumHours,
} from '@/lib/report-metrics'
import { PROJECT_STATUS_LABELS, PROJECT_STATUSES } from '@/lib/supabase/projects'
import { TASK_STATUS_LABELS, TASK_STATUSES } from '@/lib/supabase/tasks'

const sectionClass = 'rounded-lg border border-slate-200 bg-white p-5 shadow-sm'
const th = 'px-4 py-3'

export default function ReportsPage() {
  const { isAdmin } = useAppProfile()
  const { state, retry } = useReportData()
  const [projectFilter, setProjectFilter] = useState('all')

  const report = useMemo(() => {
    if (state.status !== 'ready') return null
    const { projects, tasks, today } = state
    const activeProjects = projects.filter(isActiveProject)
    const activeTasks = tasks.filter(isActiveTask)
    return {
      taskCounts: countByStatus(tasks, TASK_STATUSES),
      projectCounts: countByStatus(projects, PROJECT_STATUSES),
      projectHours: sumHours(activeProjects),
      taskHours: sumHours(activeTasks),
      projectSummaries: buildProjectSummaries(projects, tasks, today),
      taskSummaries: buildTaskSummaries(projects, tasks, today),
      activeProjects,
    }
  }, [state])

  const taskLabel = isAdmin ? 'Tasks' : 'Your tasks'

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
      <p className="mt-1 text-sm text-slate-600">
        {isAdmin
          ? 'Progress, status and hours across all projects and tasks.'
          : 'Progress, status and hours for your projects and the tasks assigned to you.'}
      </p>
      {!isAdmin && (
        <p className="mt-3 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          Project progress and project hours cover the whole project, including other people&apos;s
          work. Task counts and task hours cover only the tasks assigned to you.
        </p>
      )}

      {state.status === 'loading' && (
        <p role="status" className="mt-6 text-sm text-slate-600">
          Loading reports...
        </p>
      )}

      {state.status === 'error' && (
        <div role="alert" className="mt-6 max-w-lg rounded-lg border border-red-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-slate-900">We could not load the reports.</p>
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

      {report && state.status === 'ready' && report.activeProjects.length === 0 &&
        report.taskSummaries.length === 0 && (
          <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">No data to report yet</p>
            <p className="mt-1 text-sm text-slate-600">
              {isAdmin
                ? 'Create a project and add tasks to see reports.'
                : 'Reports appear once you are assigned to projects and tasks.'}
            </p>
          </div>
        )}

      {report && state.status === 'ready' &&
        (report.activeProjects.length > 0 || report.taskSummaries.length > 0) && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <section aria-labelledby="task-status-heading" className={sectionClass}>
                <h2 id="task-status-heading" className="text-base font-semibold text-slate-900">
                  {taskLabel} by status
                </h2>
                <ul className="mt-4 space-y-3">
                  {TASK_STATUSES.map((status) => (
                    <BreakdownRow
                      key={status}
                      label={TASK_STATUS_LABELS[status]}
                      count={report.taskCounts[status]}
                      total={state.tasks.length}
                      note={status === 'cancelled' ? 'Not in dashboard totals' : undefined}
                    />
                  ))}
                </ul>
              </section>

              <section aria-labelledby="project-status-heading" className={sectionClass}>
                <h2 id="project-status-heading" className="text-base font-semibold text-slate-900">
                  Projects by status
                </h2>
                <ul className="mt-4 space-y-3">
                  {PROJECT_STATUSES.map((status) => (
                    <BreakdownRow
                      key={status}
                      label={PROJECT_STATUS_LABELS[status]}
                      count={report.projectCounts[status]}
                      total={state.projects.length}
                      note={status === 'cancelled' ? 'Not in dashboard totals' : undefined}
                    />
                  ))}
                </ul>
              </section>
            </div>

            <section aria-labelledby="hours-heading" className={sectionClass}>
              <h2 id="hours-heading" className="text-base font-semibold text-slate-900">
                Estimated hours versus time spent
              </h2>
              <p className="mt-1 text-xs text-slate-600">Cancelled items are not included.</p>
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-medium text-slate-700">Whole projects</p>
                  <p className="mt-1 text-sm text-slate-900">
                    {formatHours(report.projectHours.spent)} h spent of{' '}
                    {formatHours(report.projectHours.estimated)} h estimated
                  </p>
                  <div className="mt-2">
                    <HoursBar
                      spent={report.projectHours.spent}
                      estimated={report.projectHours.estimated}
                      label="Project hours used"
                    />
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-700">{taskLabel}</p>
                  <p className="mt-1 text-sm text-slate-900">
                    {formatHours(report.taskHours.spent)} h spent of{' '}
                    {formatHours(report.taskHours.estimated)} h estimated
                  </p>
                  <div className="mt-2">
                    <HoursBar
                      spent={report.taskHours.spent}
                      estimated={report.taskHours.estimated}
                      label="Task hours used"
                    />
                  </div>
                </div>
              </div>
            </section>

            <section aria-labelledby="project-summary-heading">
              <h2 id="project-summary-heading" className="text-base font-semibold text-slate-900">
                Project summary
              </h2>
              {report.projectSummaries.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">No active projects.</p>
              ) : (
                <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <tr>
                        <th scope="col" className={th}>Project</th>
                        <th scope="col" className={th}>Status</th>
                        <th scope="col" className={th}>Project progress</th>
                        <th scope="col" className={`${th} text-right`}>Project hours (spent / est.)</th>
                        <th scope="col" className={th}>Hours used</th>
                        <th scope="col" className={`${th} text-right`}>{taskLabel}</th>
                        <th scope="col" className={th}>{taskLabel} breakdown</th>
                        <th scope="col" className={`${th} text-right`}>{taskLabel} hours (spent / est.)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.projectSummaries.map((row) => (
                        <tr key={row.project.id}>
                          <td className="min-w-48 px-4 py-3">
                            <Link
                              href={`/projects/${row.project.id}`}
                              className="font-medium text-blue-700 hover:underline"
                            >
                              {row.project.name}
                            </Link>
                            <p className="font-mono text-xs text-slate-600">{row.project.project_key}</p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <StatusBadge status={row.project.status} />
                          </td>
                          <td className="min-w-36 px-4 py-3">
                            <ProgressBar
                              value={row.project.progress}
                              label={`${row.project.name} progress`}
                            />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                            {formatHours(row.project.time_spent_hours)} /{' '}
                            {formatHours(row.project.estimated_hours)}
                          </td>
                          <td className="min-w-40 px-4 py-3">
                            <HoursBar
                              spent={row.project.time_spent_hours}
                              estimated={row.project.estimated_hours}
                              label={`${row.project.name} hours used`}
                            />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                            {row.taskCount}
                          </td>
                          <td className="min-w-44 px-4 py-3 text-xs text-slate-700">
                            {row.taskCount === 0 ? (
                              '--'
                            ) : (
                              <>
                                {row.openTasks} open, {row.completedTasks} completed
                                {row.blockedTasks > 0 && <>, {row.blockedTasks} blocked</>}
                                {row.overdueTasks > 0 && (
                                  <span className="font-semibold text-red-700">
                                    , {row.overdueTasks} overdue
                                  </span>
                                )}
                                {row.exceededTasks > 0 && (
                                  <span className="font-semibold text-red-700">
                                    , {row.exceededTasks} over estimate
                                  </span>
                                )}
                              </>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                            {formatHours(row.taskHours.spent)} / {formatHours(row.taskHours.estimated)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section aria-labelledby="task-summary-heading">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 id="task-summary-heading" className="text-base font-semibold text-slate-900">
                  Task summary
                </h2>
                <div>
                  <label htmlFor="project-filter" className="mr-2 text-sm text-slate-600">
                    Project
                  </label>
                  <select
                    id="project-filter"
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  >
                    <option value="all">All projects</option>
                    {report.projectSummaries.map((row) => (
                      <option key={row.project.id} value={row.project.id}>
                        {row.project.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const rows = report.taskSummaries.filter(
                  (task) => projectFilter === 'all' || task.project_id === projectFilter
                )
                if (rows.length === 0) {
                  return <p className="mt-2 text-sm text-slate-600">No tasks to show.</p>
                }
                return (
                  <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                        <tr>
                          <th scope="col" className={th}>Task</th>
                          <th scope="col" className={th}>Project</th>
                          <th scope="col" className={th}>Status</th>
                          <th scope="col" className={th}>Due</th>
                          <th scope="col" className={th}>Progress</th>
                          <th scope="col" className={`${th} text-right`}>Est. hours</th>
                          <th scope="col" className={`${th} text-right`}>Spent</th>
                          <th scope="col" className={th}>Hours used</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.map((task) => (
                          <tr key={task.id}>
                            <td className="min-w-48 px-4 py-3">
                              <p className="font-medium text-slate-900">{task.title}</p>
                              <p className="font-mono text-xs text-slate-600">{task.task_key}</p>
                            </td>
                            <td className="px-4 py-3 text-slate-700">{task.project_name}</td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <TaskStatusBadge status={task.status} />
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                              {formatDate(task.due_date)}
                              {task.overdue && (
                                <span className="ml-2 text-xs font-semibold text-red-700">Overdue</span>
                              )}
                            </td>
                            <td className="min-w-36 px-4 py-3">
                              <ProgressBar value={task.progress} label={`${task.title} progress`} />
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                              {formatHours(task.estimated_hours)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                              {formatHours(task.time_spent_hours)}
                            </td>
                            <td className="min-w-40 px-4 py-3">
                              <HoursBar
                                spent={task.time_spent_hours}
                                estimated={task.estimated_hours}
                                label={`${task.title} hours used`}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              })()}
            </section>
          </div>
        )}
    </>
  )
}
