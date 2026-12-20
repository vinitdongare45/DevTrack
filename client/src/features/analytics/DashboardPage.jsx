import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, CheckCircle2, CircleDot, RefreshCw, ShieldAlert } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ErrorState, LoadingState } from '../../components/States'
import { StatusBadge } from '../issues/StatusBadge'
import { api } from '../../lib/api'

const statuses = ['open', 'in-progress', 'resolved', 'closed']
const priorities = ['low', 'medium', 'high', 'critical']
const statusColors = {
  open: '#6366f1',
  'in-progress': '#f59e0b',
  resolved: '#10b981',
  closed: '#94a3b8',
}
const priorityColors = {
  low: '#94a3b8',
  medium: '#38bdf8',
  high: '#f97316',
  critical: '#f43f5e',
}

function MetricCard({ label, value, detail, icon: Icon, accent }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent}`}>
          <Icon aria-hidden="true" className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-950">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </article>
  )
}

function ChartPanel({ title, description, children, summary, legend }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>
      <div role="img" aria-label={summary} className="h-64 w-full">
        {children}
      </div>
      {legend}
      <p className="sr-only">{summary}</p>
    </section>
  )
}

function StatusLegend({ data }) {
  return (
    <ul aria-label="Status chart legend" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {data.map(({ name, count }) => (
        <li key={name} className="flex items-center gap-2 text-sm text-slate-600">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: statusColors[name] }} />
          <span className="capitalize">{name.replace('-', ' ')}</span>
          <span className="ml-auto font-semibold text-slate-900">{count}</span>
        </li>
      ))}
    </ul>
  )
}

export function DashboardPage() {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const activeRequest = useRef(null)
  const requestId = useRef(0)

  const loadSummary = useCallback(async () => {
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    const currentRequestId = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const { data } = await api.analytics.summary({ signal: controller.signal })
      if (requestId.current === currentRequestId) setSummary(data)
    } catch (requestError) {
      if (requestError.name !== 'AbortError' && requestId.current === currentRequestId) {
        setSummary(null)
        setError(requestError.message)
      }
    } finally {
      if (requestId.current === currentRequestId) {
        activeRequest.current = null
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) loadSummary()
    })
    return () => {
      active = false
      requestId.current += 1
      activeRequest.current?.abort()
    }
  }, [loadSummary])

  if (loading) return <LoadingState label="Loading analytics…" />
  if (error) {
    return (
      <div>
        <DashboardHeading onRefresh={loadSummary} />
        <ErrorState message={error} onRetry={loadSummary} />
      </div>
    )
  }
  if (!summary) {
    return (
      <div>
        <DashboardHeading onRefresh={loadSummary} />
        <ErrorState message="Analytics data is unavailable." onRetry={loadSummary} />
      </div>
    )
  }

  const statusData = statuses.map((name) => ({ name, count: summary.statusCounts[name] || 0 }))
  const priorityData = priorities.map((name) => ({ name, count: summary.priorityCounts[name] || 0 }))
  const completionRate = Number.isFinite(summary.completionRate) ? summary.completionRate : 0
  const statusSummary = statusData.map(({ name, count }) => `${name.replace('-', ' ')}: ${count}`).join(', ')
  const prioritySummary = priorityData.map(({ name, count }) => `${name}: ${count}`).join(', ')

  return (
    <div className="space-y-7">
      <DashboardHeading onRefresh={loadSummary} />
      <section aria-label="Issue summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total issues" value={summary.totalIssues} detail="In the shared workspace" icon={CircleDot} accent="bg-indigo-50 text-indigo-600" />
        <MetricCard label="Open" value={summary.statusCounts.open || 0} detail="Waiting to be addressed" icon={Activity} accent="bg-blue-50 text-blue-600" />
        <MetricCard label="High priority" value={(summary.priorityCounts.high || 0) + (summary.priorityCounts.critical || 0)} detail="High and critical issues" icon={ShieldAlert} accent="bg-rose-50 text-rose-600" />
        <MetricCard label="Completion rate" value={`${completionRate.toFixed(1)}%`} detail={`${(summary.statusCounts.resolved || 0) + (summary.statusCounts.closed || 0)} resolved or closed`} icon={CheckCircle2} accent="bg-emerald-50 text-emerald-600" />
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <ChartPanel
          title="Issues by status"
          description="Current distribution across the issue lifecycle"
          summary={`Status counts: ${statusSummary}. Total issues: ${summary.totalIssues}.`}
          legend={<StatusLegend data={statusData} />}
        >
          {summary.totalIssues === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">No issues to chart yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="count" nameKey="name" innerRadius={66} outerRadius={94} paddingAngle={3} stroke="none">
                  {statusData.map((entry) => <Cell key={entry.name} fill={statusColors[entry.name]} />)}
                </Pie>
                <Tooltip formatter={(value, name) => [value, String(name).replace('-', ' ')]} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartPanel>
        <ChartPanel
          title="Issues by priority"
          description="Current issue count at each priority level"
          summary={`Priority counts: ${prioritySummary}.`}
        >
          {summary.totalIssues === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">No issues to chart yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData} margin={{ top: 8, right: 12, left: -18, bottom: 4 }}>
                <CartesianGrid stroke="#eef2f7" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" name="Issues" radius={[6, 6, 0, 0]}>
                  {priorityData.map((entry) => <Cell key={entry.name} fill={priorityColors[entry.name]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartPanel>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <h2 className="font-semibold text-slate-900">Recently updated</h2>
            <p className="mt-1 text-xs text-slate-500">The five most recently updated issues, not a full activity history.</p>
          </div>
          <Link to="/issues" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">View all issues</Link>
        </div>
        {summary.recentlyUpdated.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">No issues have been created yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {summary.recentlyUpdated.map((issue) => (
              <li key={issue._id}>
                <Link to={`/issues/${issue._id}`} className="flex flex-col gap-3 px-5 py-4 hover:bg-slate-50 sm:flex-row sm:items-center sm:px-6">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{issue.title}</span>
                  <span className="flex items-center gap-2">
                    <StatusBadge value={issue.status} />
                    <StatusBadge value={issue.priority} type="priority" />
                  </span>
                  <time className="text-xs text-slate-500 sm:w-36 sm:text-right" dateTime={issue.updatedAt}>
                    {new Date(issue.updatedAt).toLocaleString()}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function DashboardHeading({ onRefresh }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-sm font-medium text-indigo-600">Workspace overview</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Dashboard</h1>
        <p className="mt-2 text-sm text-slate-500">A current snapshot of shared issue status and priority.</p>
      </div>
      <button type="button" onClick={onRefresh} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
        <RefreshCw aria-hidden="true" className="h-4 w-4" />Refresh
      </button>
    </div>
  )
}
