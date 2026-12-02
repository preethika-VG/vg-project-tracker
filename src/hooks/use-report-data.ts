'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAppProfile } from '@/components/profile-context'
import { todayLocal } from '@/lib/supabase/daily-updates'
import { getReportData, type ReportProject, type ReportTask } from '@/lib/supabase/reports'

export type ReportState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; projects: ReportProject[]; tasks: ReportTask[]; today: string }

/** Loads the projects and tasks for the Dashboard and Reports pages, scoped to the signed-in user. */
export function useReportData(): { state: ReportState; retry: () => void } {
  const { isAdmin, profile } = useAppProfile()
  const viewerId = profile.id

  const [state, setState] = useState<ReportState>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    getReportData({ id: viewerId, isAdmin })
      .then((result) => {
        if (cancelled) return
        setState(
          result.status === 'ok'
            ? {
                status: 'ready',
                projects: result.data.projects,
                tasks: result.data.tasks,
                today: todayLocal(),
              }
            : { status: 'error' }
        )
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [viewerId, isAdmin, reloadKey])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setReloadKey((key) => key + 1)
  }, [])

  return { state, retry }
}
