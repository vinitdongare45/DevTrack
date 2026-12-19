import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { IssueForm } from './IssueForm'
import { issueApi } from './issueApi'

export function IssueCreatePage() {
  return (
    <div>
      <Link to="/issues" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />Back to issues
      </Link>
      <div className="mb-6 mt-5">
        <p className="text-sm font-medium text-indigo-600">Issue management</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Create issue</h1>
        <p className="mt-2 text-sm text-slate-500">Share a clear description so the team can investigate.</p>
      </div>
      <IssueForm submitLabel="Create issue" onSubmit={(body) => issueApi.create(body)} />
    </div>
  )
}
