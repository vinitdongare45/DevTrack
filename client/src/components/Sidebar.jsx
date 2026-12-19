import { Bug, ChartNoAxesCombined, ClipboardList, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'

export function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <button
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Main navigation"
      >
        <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Bug aria-hidden="true" className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-950">DevTrack</span>
          <button className="ml-auto rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Close navigation" onClick={onClose}>
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <nav className="space-y-1 px-3 py-5">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Workspace</p>
          <NavLink
            to="/dashboard"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'
              }`
            }
          >
            <ChartNoAxesCombined aria-hidden="true" className="h-4 w-4" />
            Dashboard
          </NavLink>
          <NavLink
            to="/issues"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'
              }`
            }
          >
            <ClipboardList aria-hidden="true" className="h-4 w-4" />
            All issues
          </NavLink>
        </nav>
        <div className="mt-auto border-t border-slate-100 p-4">
          <p className="text-xs leading-5 text-slate-400">Shared issue workspace</p>
        </div>
      </aside>
    </>
  )
}
