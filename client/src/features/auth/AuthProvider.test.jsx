import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'

const restoredUser = {
  _id: '65a000000000000000000001',
  name: 'Old Session',
  email: 'old@example.com',
}

const signedInUser = {
  _id: '65a000000000000000000002',
  name: 'New Session',
  email: 'new@example.com',
}

const jsonResponse = (status, data) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
})

function SessionControls() {
  const { user, login } = useAuth()
  return (
    <div>
      <button onClick={() => login({ email: signedInUser.email, password: 'password' })}>
        Sign in
      </button>
      <p>{user?.name || 'No session'}</p>
    </div>
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('AuthProvider session restoration', () => {
  it('does not let an older restoration response overwrite a newer login', async () => {
    let resolveRestore
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (url === '/api/auth/me') {
        return new Promise((resolve) => {
          resolveRestore = () => resolve(jsonResponse(200, { user: restoredUser }))
        })
      }
      if (url === '/api/auth/login') {
        return jsonResponse(200, { user: signedInUser })
      }
      throw new Error(`Unexpected request: ${url}`)
    }))
    const actor = userEvent.setup()
    render(
      <AuthProvider>
        <SessionControls />
      </AuthProvider>,
    )

    await actor.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('New Session')).toBeInTheDocument()
    resolveRestore()
    await Promise.resolve()
    expect(screen.getByText('New Session')).toBeInTheDocument()
    expect(screen.queryByText('Old Session')).not.toBeInTheDocument()
  })
})
