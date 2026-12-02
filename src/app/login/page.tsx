import type { Metadata } from 'next'
import LoginForm from './login-form'

export const metadata: Metadata = {
  title: 'Log in | VG Project Tracker',
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      <section className="flex flex-col justify-center bg-slate-900 px-8 py-10 text-white lg:w-1/2 lg:px-16">
        <p className="text-sm font-medium uppercase tracking-widest text-blue-300">
          Value Global
        </p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">VG Project Tracker</h1>
        <p className="mt-4 max-w-md text-slate-300">
          Plan projects, assign tasks, record daily updates and track progress and
          time in one place.
        </p>
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          <div className="rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">Log in</h2>
            <p className="mt-1 mb-6 text-sm text-slate-600">
              Use the account provided by your administrator.
            </p>
            <LoginForm />
          </div>
        </div>
      </section>
    </main>
  )
}
