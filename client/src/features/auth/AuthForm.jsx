import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Bug } from 'lucide-react'
import { FormField } from '../../components/FormField'
import { useAuth } from './useAuth'
import { loginSchema, registerSchema } from './authSchemas'

export function AuthForm({ mode }) {
  const isRegister = mode === 'register'
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setErrors((current) => ({ ...current, [event.target.name]: '' }))
    setRequestError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    const schema = isRegister ? registerSchema : loginSchema
    const formValues = isRegister
      ? values
      : { email: values.email, password: values.password }
    const parsed = schema.safeParse(formValues)
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [issue.path[0], issue.message])))
      return
    }

    setSubmitting(true)
    setRequestError('')
    try {
      if (isRegister) await register(parsed.data)
      else await login(parsed.data)
      navigate(location.state?.from?.pathname || '/issues', { replace: true })
    } catch (error) {
      setRequestError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <Bug aria-hidden="true" className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-950">DevTrack</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isRegister ? 'Create your workspace account' : 'Sign in to your issue workspace'}
          </p>
        </div>
        <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8" noValidate>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isRegister ? 'Create account' : 'Welcome back'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {isRegister ? 'Get started managing issues together.' : 'Enter your details to continue.'}
            </p>
          </div>
          {requestError && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">{requestError}</p>}
          {isRegister && (
            <FormField
              id="name"
              name="name"
              label="Full name"
              autoComplete="name"
              value={values.name}
              onChange={update}
              error={errors.name}
              required
            />
          )}
          <FormField
            id="email"
            name="email"
            label="Email address"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={update}
            error={errors.email}
            required
          />
          <FormField
            id="password"
            name="password"
            label="Password"
            type="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            value={values.password}
            onChange={update}
            error={errors.password}
            hint={isRegister ? 'At least 8 characters.' : undefined}
            required
          />
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
            {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
          </button>
          <p className="text-center text-sm text-slate-500">
            {isRegister ? 'Already have an account?' : 'New to DevTrack?'}{' '}
            <Link className="font-semibold text-indigo-600 hover:text-indigo-700" to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </form>
        <p className="mt-6 text-center text-xs text-slate-400">
          Secure session protected by HttpOnly cookies.
        </p>
      </div>
    </main>
  )
}
