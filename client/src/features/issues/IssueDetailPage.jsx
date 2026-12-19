import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Pencil, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorState, LoadingState } from '../../components/States'
import { StatusBadge } from './StatusBadge'
import { issueApi } from './issueApi'

export function IssueDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [retry, setRetry] = useState(0)
  const [state, setState] = useState({ id: '', issue: null, error: '' })
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    let active = true
    issueApi.get(id)
      .then(({ data }) => {
        if (active) setState({ id, issue: data, error: '' })
      })
      .catch((requestError) => {
        if (active) setState({ id, issue: null, error: requestError.message })
      })
    return () => {
      active = false
    }
  }, [id, retry])

  const current = state.id === id
  const issue = current ? state.issue : null
  const error = current ? state.error : ''
  const loading = !current
  const load = () => setRetry((value) => value + 1)

  const removeIssue = async () => {
    setDeleting(true)
    setDeleteError('')
    try {
      await issueApi.delete(id)
      navigate('/issues', { replace: true, state: { notice: 'Issue deleted.' } })
    } catch (requestError) {
      setDeleteError(requestError.message)
      setConfirmOpen(false)
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <LoadingState label="Loading issue…" />
  if (error) return <ErrorState message={error} onRetry={load} />
  return (
    <div>
      <Link to="/issues" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />All issues
      </Link>
      {location.state?.notice && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{location.state.notice}</p>}
      {deleteError && <div className="mt-4"><ErrorState message={deleteError} /></div>}
      <article className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-indigo-600">Issue details</p>
            <h1 className="mt-2 break-words text-2xl font-bold tracking-tight text-slate-950">{issue.title}</h1>
            <div className="mt-4 flex flex-wrap gap-2">
              <StatusBadge value={issue.status} />
              <StatusBadge value={issue.priority} type="priority" />
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Link to={`/issues/${id}/edit`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Pencil aria-hidden="true" className="h-4 w-4" />Edit
            </Link>
            <button type="button" onClick={() => setConfirmOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50">
              <Trash2 aria-hidden="true" className="h-4 w-4" /><span className="sr-only sm:not-sr-only">Delete</span>
            </button>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-100 pt-6">
          <h2 className="text-sm font-semibold text-slate-900">Description</h2>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">
            {issue.description || 'No description provided.'}
          </p>
        </div>
        <dl className="mt-8 grid gap-5 border-t border-slate-100 pt-6 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Reported by</dt>
            <dd className="mt-1 text-sm font-medium text-slate-800">{issue.reporter?.name || 'Unknown'}</dd>
            <dd className="text-sm text-slate-500">{issue.reporter?.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Assigned to</dt>
            <dd className="mt-1 text-sm font-medium text-slate-800">{issue.assignee?.name || 'Unassigned'}</dd>
            {issue.assignee?.email && <dd className="text-sm text-slate-500">{issue.assignee.email}</dd>}
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Created</dt>
            <dd className="mt-1 flex items-center gap-2 text-sm text-slate-600"><CalendarDays aria-hidden="true" className="h-4 w-4" />{new Date(issue.createdAt).toLocaleString()}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Last updated</dt>
            <dd className="mt-1 flex items-center gap-2 text-sm text-slate-600"><CalendarDays aria-hidden="true" className="h-4 w-4" />{new Date(issue.updatedAt).toLocaleString()}</dd>
          </div>
        </dl>
      </article>
      {confirmOpen && (
        <ConfirmDialog
          title="Delete this issue?"
          description="This action cannot be undone. The issue will be removed from the shared workspace."
          busy={deleting}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={removeIssue}
        />
      )}
    </div>
  )
}
