'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useCurrentProfile } from '@/hooks/use-current-profile'
import { ProfileProvider, ROLE_LABELS } from '@/components/profile-context'

interface NavItem {
  label: string
  href: string | null // null = page not built yet
  adminOnly: boolean
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', adminOnly: false },
  { label: 'Projects', href: '/projects', adminOnly: false },
  { label: 'Tasks', href: '/tasks', adminOnly: false },
  { label: 'Daily Updates', href: '/daily-updates', adminOnly: false },
  { label: 'Reports', href: '/reports', adminOnly: false },
  { label: 'Settings', href: null, adminOnly: true },
]

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const { profile, fullName, role, isAdmin, isAuthenticated, loading, error, refresh } =
    useCurrentProfile()
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  // Send signed-out visitors to the login page.
  useEffect(() => {
    if (!loading && !error && !isAuthenticated) {
      router.replace('/login')
    }
  }, [loading, error, isAuthenticated, router])

  async function handleLogout() {
    setSigningOut(true)
    setSignOutError(null)
    const { error: signOutErr } = await supabase.auth.signOut()
    if (signOutErr) {
      setSignOutError('Could not log out. Please try again.')
      setSigningOut(false)
      return
    }
    router.replace('/login')
  }

  if (loading || (!error && !isAuthenticated)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-600" role="status">
          Loading...
        </p>
      </main>
    )
  }

  if (error || !profile || !role) {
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
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Log out
            </button>
          </div>
        </div>
      </main>
    )
  }

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin)

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 md:flex-row">
      <aside className="bg-slate-900 text-white md:w-60 md:shrink-0">
        <div className="px-6 py-4 md:py-6">
          <p className="text-xs font-medium uppercase tracking-widest text-blue-300">
            Value Global
          </p>
          <p className="text-lg font-bold">VG Project Tracker</p>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
          {visibleNav.map((item) => {
            if (!item.href) {
              return (
                <span
                  key={item.label}
                  aria-disabled="true"
                  title="Coming soon"
                  className="cursor-not-allowed whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-slate-400"
                >
                  {item.label}
                </span>
              )
            }
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ${
                  active ? 'bg-blue-700' : 'text-slate-200 hover:bg-slate-800'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">{fullName || 'Unnamed user'}</p>
            <p className="text-xs text-slate-600">{ROLE_LABELS[role]}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={signingOut}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingOut ? 'Logging out...' : 'Log out'}
          </button>
        </header>

        <main className="flex-1 px-6 py-8">
          {signOutError && (
            <p role="alert" className="mb-4 text-sm text-red-700">
              {signOutError}
            </p>
          )}
          <ProfileProvider value={{ profile, fullName: fullName ?? '', role, isAdmin }}>
            {children}
          </ProfileProvider>
        </main>
      </div>
    </div>
  )
}
