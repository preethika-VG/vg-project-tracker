'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import DailyUpdateForm, { type DailyUpdateFormValues } from '@/components/daily-update-form'
import { useAppProfile } from '@/components/profile-context'
import {
  earliestEditableDate,
  getDailyUpdateById,
  todayLocal,
  updateDailyUpdate,
} from '@/lib/supabase/daily-updates'
import type { DailyUpdate } from '@/lib/supabase/types'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'not_found' }
  | { status: 'ready'; update: DailyUpdate; taskLabel: string }

function Notice({ title, message }: { title: string; message?: string }) {
  return (
    <div className="max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      {message && <p className="mt-2 text-sm text-slate-600">{message}</p>}
      <Link
        href="/daily-updates"
        className="mt-4 inline-block text-sm font-semibold text-blue-700 hover:underline"
      >
        Back to daily updates
      </Link>
    </div>
  )
}

export default function EditDailyUpdatePage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = Array.isArray(params.id) ? params.id[0] : params.id
  const { isAdmin, profile } = useAppProfile()

  const [today] = useState(() => todayLocal())
  const [state, setState] = useState<State>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  const viewerId = profile.id

  useEffect(() => {
    // Admins have a read-only view, so there is nothing to load for them.
    if (isAdmin) return
    let cancelled = false
    getDailyUpdateById(id, { id: viewerId, isAdmin })
      .then((result) => {
        if (cancelled) return
        if (result.status === 'ok') {
          setState({ status: 'ready', update: result.update, taskLabel: result.taskLabel })
        } else if (result.status === 'not_found') {
          setState({ status: 'not_found' })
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
  }, [id, reloadKey, viewerId, isAdmin])

  if (isAdmin) {
    return (
      <Notice
        title="Read-only for administrators"
        message="Administrators can view daily updates but cannot edit or delete them."
      />
    )
  }

  if (state.status === 'loading') {
    return (
      <p role="status" className="text-sm text-slate-600">
        Loading update...
      </p>
    )
  }

  if (state.status === 'not_found') {
    return <Notice title="Update not found" message="This update does not exist, or it is not yours." />
  }

  if (state.status === 'error') {
    return (
      <div role="alert" className="max-w-lg rounded-lg border border-red-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-slate-900">We could not load this update.</p>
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

  const { update, taskLabel } = state

  // Hints only: the database enforces both rules.
  if (update.user_id !== profile.id) {
    return <Notice title="Not your update" message="You can only edit your own daily updates." />
  }
  if (update.update_date < earliestEditableDate(today)) {
    return (
      <Notice
        title="Editing is closed for this update"
        message="Updates can only be changed for today and the previous six days."
      />
    )
  }

  async function handleSave(values: DailyUpdateFormValues) {
    const result = await updateDailyUpdate(update.id, {
      hours_spent: values.hours_spent,
      completed_today: values.completed_today,
      comments: values.comments,
      issues_blockers: values.issues_blockers,
      tomorrow_plan: values.tomorrow_plan,
      task_status: values.task_status,
      task_progress: values.task_progress,
    })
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
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Edit daily update</h1>

      <DailyUpdateForm
        today={today}
        isAdmin={isAdmin}
        update={update}
        taskLabel={taskLabel}
        submitLabel="Save changes"
        submittingLabel="Saving..."
        cancelHref="/daily-updates"
        onSubmit={handleSave}
      />
    </div>
  )
}
