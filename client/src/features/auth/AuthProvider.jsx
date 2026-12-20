import { useCallback, useEffect, useMemo, useState } from 'react'
import { advanceSessionGeneration, api, getSessionGeneration } from '../../lib/api'
import { AuthContext } from './AuthContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const clearSession = useCallback(() => {
    advanceSessionGeneration()
    setUser(null)
  }, [])

  useEffect(() => {
    let active = true
    const requestGeneration = getSessionGeneration()
    const handleUnauthorized = (event) => {
      if (
        active &&
        event.detail?.sessionGeneration === getSessionGeneration()
      ) {
        clearSession()
      }
    }

    window.addEventListener('devtrack:unauthorized', handleUnauthorized)
    api.auth.me()
      .then(({ user: currentUser }) => {
        if (active && getSessionGeneration() === requestGeneration) {
          advanceSessionGeneration()
          setUser(currentUser)
        }
      })
      .catch(() => {
        if (active && getSessionGeneration() === requestGeneration) setUser(null)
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
    advanceSessionGeneration()
    setUser(result.user)
    return result.user
  }

  const register = async (values) => {
    const result = await api.auth.register(values)
    advanceSessionGeneration()
    setUser(result.user)
    return result.user
  }

  const logout = async () => {
    try {
      await api.auth.logout()
      advanceSessionGeneration()
      setUser(null)
    } catch (error) {
      if (error.status === 401) {
        advanceSessionGeneration()
        setUser(null)
        return
      }
      throw error
    }
  }

  const value = useMemo(
    () => ({ user, loading, login, register, logout, clearSession }),
    [user, loading, clearSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
