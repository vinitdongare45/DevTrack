import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from '../../components/States'
import { StatusBadge } from './StatusBadge'
import { issuePriorities, issueStatuses } from './issueSchemas'
import { useIssues } from './useIssues'

const initialFilters = { q: '', status: '', priority: '', sortBy: 'createdAt', sortOrder: 'desc' }
const initialPageFromUrl = (value) => {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1
}

export function IssueListPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const [filters, setFilters] = useState(() => ({
    ...initialFilters,
    q: searchParams.get('q') || '',
    status: searchParams.get('status') || '',
    priority: searchParams.get('priority') || '',
    sortBy: searchParams.get('sortBy') || 'createdAt',
    sortOrder: searchParams.get('sortOrder') || 'desc',
  }))
  const [searchQuery, setSearchQuery] = useState(filters.q)
  const [page, setPage] = useState(() => initialPageFromUrl(searchParams.get('page')))
  const notice = location.state?.notice || ''
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(filters.q), 250)
    return () => clearTimeout(timer)
  }, [filters.q])

  const params = {
    page,
    limit: 10,
    ...(searchQuery ? { q: searchQuery } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.priority ? { priority: filters.priority } : {}),
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
  }
  const { data: issues, meta, loading, error, reload } = useIssues(params)

  useEffect(() => {
    let active = true
    if (!loading && !error && meta && page !== meta.page) {
      queueMicrotask(() => {
        if (active) setPage(meta.page)
      })
    }
    return () => {
      active = false
    }
  }, [error, loading, meta, page])

  const updateFilter = (event) => {
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
    setPage(1)
  }

  const resetFilters = () => {
    setFilters(initialFilters)
    setPage(1)
  }
  const currentPage = meta?.page ?? page

  return (
    <div>
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-indigo-600">Workspace</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Issues</h1>
          <p className="mt-2 text-sm text-slate-500">Track, prioritize, and resolve work across your team.</p>
        </div>
        <Link to="/issues/new" className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700">
          <Plus aria-hidden="true" className="h-4 w-4" />New issue
        </Link>
      </div>
      {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <form onSubmit={(event) => { event.preventDefault(); setPage(1) }} className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_repeat(3,minmax(130px,180px))]">
          <label className="relative block">
            <span className="sr-only">Search issues</span>
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input name="q" value={filters.q} onChange={updateFilter} placeholder="Search title and description" className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </label>
          <label className="block">
            <span className="sr-only">Filter by status</span>
            <select name="status" value={filters.status} onChange={updateFilter} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100">
              <option value="">All statuses</option>
              {issueStatuses.map((status) => <option value={status} key={status}>{status.replace('-', ' ')}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Filter by priority</span>
            <select name="priority" value={filters.priority} onChange={updateFilter} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100">
              <option value="">All priorities</option>
              {issuePriorities.map((priority) => <option value={priority} key={priority}>{priority}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Sort issues</span>
            <select
              aria-label="Sort issues"
              value={`${filters.sortBy}:${filters.sortOrder}`}
              onChange={(event) => {
                const [sortBy, sortOrder] = event.target.value.split(':')
                setFilters((current) => ({ ...current, sortBy, sortOrder }))
                setPage(1)
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="createdAt:asc">Oldest first</option>
              <option value="updatedAt:desc">Recently updated</option>
              <option value="title:asc">Title A–Z</option>
              <option value="priority:desc">Priority</option>
            </select>
          </label>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
            {meta ? `${meta.total} ${meta.total === 1 ? 'issue' : 'issues'}` : 'Search and filter the shared workspace'}
          </p>
          <button type="button" onClick={resetFilters} className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">Clear filters</button>
        </div>
      </form>

      {loading ? <LoadingState label="Loading issues…" /> : error ? <ErrorState message={error} onRetry={reload} /> : issues.length === 0 ? (
        <EmptyState
          title={filters.q || filters.status || filters.priority ? 'No matching issues' : 'No issues yet'}
          description={filters.q || filters.status || filters.priority ? 'Try another search or clear the filters.' : 'Create the first issue to start tracking work.'}
          action={filters.q || filters.status || filters.priority
            ? <button type="button" onClick={resetFilters} className="font-semibold text-indigo-600">Clear filters</button>
            : <Link to="/issues/new" className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"><Plus aria-hidden="true" className="h-4 w-4" />Create issue</Link>}
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="hidden grid-cols-[minmax(220px,1fr)_150px_120px_160px_140px] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
              <span>Issue</span><span>Status</span><span>Priority</span><span>Assignee</span><span>Updated</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {issues.map((issue) => (
                <li key={issue._id}>
                  <Link to={`/issues/${issue._id}`} className="grid gap-3 px-4 py-4 hover:bg-slate-50 sm:px-5 md:grid-cols-[minmax(220px,1fr)_150px_120px_160px_140px] md:items-center md:gap-4">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-900">{issue.title}</span>
                      <span className="mt-1 block truncate text-xs text-slate-500">{issue.description || 'No description'}</span>
                      <span className="mt-2 block text-xs text-slate-400 md:hidden">{issue.assignee?.name || 'Unassigned'} · {new Date(issue.updatedAt).toLocaleDateString()}</span>
                    </span>
                    <span><span className="mb-1 block text-[10px] font-semibold uppercase text-slate-400 md:hidden">Status</span><StatusBadge value={issue.status} /></span>
                    <span><span className="mb-1 block text-[10px] font-semibold uppercase text-slate-400 md:hidden">Priority</span><StatusBadge value={issue.priority} type="priority" /></span>
                    <span className="hidden truncate text-sm text-slate-600 md:block">{issue.assignee?.name || 'Unassigned'}</span>
                    <span className="hidden text-sm text-slate-500 md:block">{new Date(issue.updatedAt).toLocaleDateString()}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {meta && (
            <nav aria-label="Issue pagination" className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">Page {currentPage} of {Math.max(meta.totalPages, 1)}</p>
              <div className="flex gap-2">
                <button type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft aria-hidden="true" className="h-4 w-4" />Previous</button>
                <button type="button" disabled={currentPage >= meta.totalPages} onClick={() => setPage(currentPage + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next<ChevronRight aria-hidden="true" className="h-4 w-4" /></button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  )
}
