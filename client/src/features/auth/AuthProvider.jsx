import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../../lib/api'
import { AuthContext } from './AuthContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const clearSession = useCallback(() => {
    setUser(null)
  }, [])

  useEffect(() => {
    let active = true
    const handleUnauthorized = () => {
      if (active) clearSession()
    }

    window.addEventListener('devtrack:unauthorized', handleUnauthorized)
    api.auth.me()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      window.removeEventListener('devtrack:unauthorized', handleUnauthorized)
    }
  }, [clearSession])

  const login = async (values) => {
    const result = await api.auth.login(values)
    setUser(result.user)
    return result.user
  }

  const register = async (values) => {
    const result = await api.auth.register(values)
    setUser(result.user)
    return result.user
  }

  const logout = async () => {
    try {
      await api.auth.logout()
    } finally {
      setUser(null)
    }
  }

  const value = useMemo(
    () => ({ user, loading, login, register, logout, clearSession }),
    [user, loading, clearSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
