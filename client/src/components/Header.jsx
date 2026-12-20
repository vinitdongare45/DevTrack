import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth'

export function Header() {
  const { user, logout } = useAuth()
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  const signOut = async () => {
    if (loggingOut) return
    setLogoutError('')
    setLoggingOut(true)
    try {
      await logout()
    } catch (error) {
      setLogoutError(error.message)
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <header className="flex min-h-16 items-center justify-between border-b border-slate-200 bg-white px-4 py-2 sm:px-8">
      {logoutError ? <p role="alert" className="text-sm text-rose-700">{logoutError}</p> : <span className="hidden text-sm text-slate-500 lg:block">Issue workspace</span>}
      <div className="ml-auto flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700">
          {user?.name?.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="max-w-40 truncate text-sm font-semibold text-slate-800">{user?.name}</p>
          <p className="max-w-40 truncate text-xs text-slate-500">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={signOut}
          disabled={loggingOut}
          aria-busy={loggingOut}
          className="ml-2 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60"
          aria-label="Sign out"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          <span className="sr-only xl:not-sr-only">{loggingOut ? 'Signing out…' : 'Sign out'}</span>
        </button>
      </div>
    </header>
  )
}
