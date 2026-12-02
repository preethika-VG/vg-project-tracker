'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAppProfile } from '@/components/profile-context'
import ProjectForm, { type ProjectFormValues } from '@/components/project-form'
import { createProject } from '@/lib/supabase/projects'

export default function NewProjectPage() {
  const router = useRouter()
  const { isAdmin } = useAppProfile()

  // The database enforces this too; this screen is only a convenience.
  if (!isAdmin) {
    return (
      <div role="alert" className="max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Administrators only</h1>
        <p className="mt-2 text-sm text-slate-600">Only administrators can create projects.</p>
        <Link href="/projects" className="mt-4 inline-block text-sm font-semibold text-blue-700 hover:underline">
          Back to projects
        </Link>
      </div>
    )
  }

  async function handleCreate(values: ProjectFormValues) {
    // Progress is not sent: new projects start at 0 and the database sets the key.
    const { progress: _progress, ...input } = values
    void _progress
    const result = await createProject(input)
    if (result.status === 'ok') {
      router.push('/projects')
      return { status: 'ok' as const }
    }
    return result
  }

  return (
    <div className="max-w-2xl">
      <Link href="/projects" className="text-sm font-medium text-blue-700 hover:underline">
        Back to projects
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">New project</h1>
      <p className="mt-1 text-sm text-slate-600">
        A project key (for example PRJ-0001) is assigned automatically when you save.
      </p>

      <ProjectForm
        submitLabel="Create project"
        submittingLabel="Creating..."
        cancelHref="/projects"
        onSubmit={handleCreate}
      />
    </div>
  )
}
