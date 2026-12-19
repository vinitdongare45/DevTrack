import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { ErrorState, LoadingState } from '../../components/States'
import { IssueForm } from './IssueForm'
import { issueApi } from './issueApi'

export function IssueEditPage() {
  const { id } = useParams()
  const [retry, setRetry] = useState(0)
  const [state, setState] = useState({ id: '', issue: null, error: '' })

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
  const reload = () => setRetry((value) => value + 1)

  if (loading) return <LoadingState label="Loading issue…" />
  if (error) return <ErrorState message={error} onRetry={reload} />
  return (
    <div>
      <Link to={`/issues/${id}`} className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />Back to issue
      </Link>
      <div className="mb-6 mt-5">
        <p className="text-sm font-medium text-indigo-600">Issue management</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Edit issue</h1>
      </div>
      <IssueForm initialIssue={issue} submitLabel="Save changes" onSubmit={(body) => issueApi.update(id, body)} />
    </div>
  )
}
