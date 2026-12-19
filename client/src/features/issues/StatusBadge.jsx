const statusStyles = {
  open: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  'in-progress': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  closed: 'bg-slate-100 text-slate-600 ring-slate-500/20',
}

const priorityStyles = {
  low: 'bg-slate-100 text-slate-600',
  medium: 'bg-sky-50 text-sky-700',
  high: 'bg-orange-50 text-orange-700',
  critical: 'bg-rose-50 text-rose-700',
}

export function StatusBadge({ value, type = 'status' }) {
  const styles = type === 'priority' ? priorityStyles : statusStyles
  const label = value?.replace('-', ' ') || 'Unknown'
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${styles[value] || 'bg-slate-100 text-slate-600'} ${type === 'status' ? 'ring-1 ring-inset' : ''}`}>
      {label}
    </span>
  )
}
