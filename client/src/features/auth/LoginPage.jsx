import { Navigate } from 'react-router-dom'
import { useAuth } from './useAuth'
import { AuthForm } from './AuthForm'

export function LoginPage() {
  const { user } = useAuth()
  return user ? <Navigate to="/issues" replace /> : <AuthForm mode="login" />
}
