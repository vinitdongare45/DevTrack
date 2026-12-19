import { Navigate } from 'react-router-dom'
import { useAuth } from './useAuth'
import { AuthForm } from './AuthForm'

export function RegisterPage() {
  const { user } = useAuth()
  return user ? <Navigate to="/issues" replace /> : <AuthForm mode="register" />
}
