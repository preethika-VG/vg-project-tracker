'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import DailyUpdateForm, { type DailyUpdateFormValues } from '@/components/daily-update-form'
import { useAppProfile } from '@/components/profile-context'
import {
  createDailyUpdate,
  getMyAssignedTasks,
  todayLocal,
  type AssignedTask,
} from '@/lib/supabase/daily-updates'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; tasks: AssignedTask[] }

export default function NewDailyUpdatePage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-sm text-slate-600">
          Loading...
        </p>
      }
    >
      <NewDailyUpdateContent />
    </Suspense>
  )
}

function NewDailyUpdateContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isAdmin, profile } = useAppProfile()

  const [today] = useState(() => todayLocal())
  const [state, setState] = useState<State>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  const userId = profile.id
  const preselectedTaskId = searchParams.get('task') ?? undefined

  useEffect(() => {
    let cancelled = false
    getMyAssignedTasks(userId)
      .then((result) => {
        if (cancelled) return
        setState(
          result.status === 'ok' ? { status: 'ready', tasks: result.tasks } : { status: 'error' }
        )
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [userId, reloadKey])

  async function handleCreate(values: DailyUpdateFormValues) {
    const result = await createDailyUpdate({ user_id: userId, ...values })
    if (result.status === 'ok') {
      router.push('/daily-updates')
    }
    return result
  }

  return (
    <div className="max-w-2xl">
      <Link href="/daily-updates" className="text-sm font-medium text-blue-700 hover:underline">
        Back to daily updates
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Add daily update</h1>
      <p className="mt-1 text-sm text-slate-600">
        Record your work on a task assigned to you.
        {!isAdmin && ' You can add updates for today and the previous six days.'}
      </p>

      {state.status === 'loading' && (
        <p role="status" className="mt-6 text-sm text-slate-600">
          Loading your tasks...
        </p>
      )}

      {state.status === 'error' && (
        <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-slate-900">We could not load your tasks.</p>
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
      )}

      {state.status === 'ready' && state.tasks.length === 0 && (
        <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-900">No tasks to update</p>
          <p className="mt-1 text-sm text-slate-600">
            You have no open tasks assigned to you. Ask your administrator to assign one.
          </p>
        </div>
      )}

      {state.status === 'ready' && state.tasks.length > 0 && (
        <DailyUpdateForm
          today={today}
          isAdmin={isAdmin}
          tasks={state.tasks}
          initialTaskId={preselectedTaskId}
          submitLabel="Submit update"
          submittingLabel="Submitting..."
          cancelHref="/daily-updates"
          onSubmit={handleCreate}
        />
      )}
    </div>
  )
}
