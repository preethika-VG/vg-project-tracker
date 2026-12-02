'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCurrentProfile } from '@/hooks/use-current-profile'

export default function Home() {
  const router = useRouter()
  const { isAuthenticated, loading, error, refresh } = useCurrentProfile()

  useEffect(() => {
    if (loading) return
    // On a profile error we stay here and show a message, so there is no redirect loop.
    if (error) return
    router.replace(isAuthenticated ? '/dashboard' : '/login')
  }, [loading, error, isAuthenticated, router])

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div
          role="alert"
          className="w-full max-w-md rounded-lg border border-red-200 bg-white p-6 text-center shadow-sm"
        >
          <h1 className="text-lg font-semibold text-slate-900">
            We could not load your profile
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Please try again. If the problem continues, contact your administrator.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void refresh()}
              className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Try again
            </button>
            <Link
              href="/login"
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Go to login
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50">
      <p className="text-sm text-slate-600" role="status">
        Loading VG Project Tracker...
      </p>
    </main>
  )
}
