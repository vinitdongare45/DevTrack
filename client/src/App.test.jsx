import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './features/auth/AuthProvider'

const user = {
  _id: '65a000000000000000000001',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
}

const issue = {
  _id: '65a000000000000000000010',
  title: 'Search regression',
  description: 'Searching in the issue list fails.',
  status: 'open',
  priority: 'high',
  reporter: user,
  assignee: null,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-02T10:00:00.000Z',
}

const jsonResponse = (status, data) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
})

const noContentResponse = {
  ok: true,
  status: 204,
  json: async () => null,
}

const renderApp = (path = '/issues') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )

const setupFetch = (handler) => {
  const fetchMock = vi.fn(handler)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('authentication and protected routes', () => {
  it('redirects unauthenticated users from protected pages to login', async () => {
    setupFetch(async () => jsonResponse(401, { message: 'Authentication required' }))
    renderApp('/issues')

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toBeInTheDocument()
  })

  it('logs in, restores the cookie session, and calls the API with credentials', async () => {
    const fetchMock = setupFetch(async (url, options) => {
      if (url === '/api/auth/me') {
        return jsonResponse(401, { message: 'Authentication required' })
      }
      if (url === '/api/auth/login') {
        expect(options.credentials).toBe('include')
        return jsonResponse(200, { user })
      }
      if (String(url).startsWith('/api/issues')) {
        return jsonResponse(200, { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const actor = userEvent.setup()
    renderApp('/login')

    await actor.type(await screen.findByLabelText('Email address'), user.email)
    await actor.type(screen.getByLabelText('Password'), 'secure-password')
    await actor.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: 'Issues' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ credentials: 'include', method: 'POST' }),
    )
  })

  it('validates and registers an account', async () => {
    const fetchMock = setupFetch(async (url, options) => {
      if (url === '/api/auth/me') return jsonResponse(401, { message: 'Authentication required' })
      if (url === '/api/auth/register') {
        expect(options.credentials).toBe('include')
        return jsonResponse(201, { user })
      }
      if (String(url).startsWith('/api/issues')) {
        return jsonResponse(200, { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const actor = userEvent.setup()
    renderApp('/register')

    await actor.click(await screen.findByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Too small: expected string to have >=2 characters')).toBeInTheDocument()
    await actor.type(screen.getByLabelText('Full name'), user.name)
    await actor.type(screen.getByLabelText('Email address'), user.email)
    await actor.type(screen.getByLabelText('Password'), 'secure-password')
    await actor.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { name: 'Issues' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
  })

  it('restores an existing cookie session and logs out', async () => {
    const fetchMock = setupFetch(async (url) => {
      if (url === '/api/auth/me') return jsonResponse(200, { user })
      if (url === '/api/auth/logout') return noContentResponse
      if (String(url).startsWith('/api/issues')) {
        return jsonResponse(200, { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const actor = userEvent.setup()
    renderApp('/issues')

    expect(await screen.findByRole('heading', { name: 'Issues' })).toBeInTheDocument()
    expect(screen.getByText(user.email)).toBeInTheDocument()
    expect(await screen.findByText('No issues yet')).toBeInTheDocument()
    await actor.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
  })

  it('redirects an expired protected session to login', async () => {
    setupFetch(async (url) => {
      if (url === '/api/auth/me') return jsonResponse(200, { user })
      if (String(url).startsWith('/api/issues')) {
        return jsonResponse(401, { message: 'Authentication required' })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderApp('/issues')

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })
})

describe('issue management interactions', () => {
  it('filters the issue list and reports API failures accessibly', async () => {
    const fetchMock = setupFetch(async (url) => {
      if (url === '/api/auth/me') return jsonResponse(200, { user })
      if (String(url).startsWith('/api/issues')) {
        if (String(url).includes('q=missing')) {
          return jsonResponse(500, { message: 'Issue service unavailable' })
        }
        return jsonResponse(200, { data: [issue], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const actor = userEvent.setup()
    renderApp()

    expect(await screen.findByText(issue.title)).toBeInTheDocument()
    await actor.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'open')
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('status=open'))).toBe(true)
    })
    const search = screen.getByRole('textbox', { name: 'Search issues' })
    await actor.type(search, 'missing')
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('q=missing'))).toBe(true)
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Issue service unavailable')
  })

  it('moves through paginated issue results', async () => {
    const fetchMock = setupFetch(async (url) => {
      if (url === '/api/auth/me') return jsonResponse(200, { user })
      if (String(url).startsWith('/api/issues')) {
        const page = new URL(String(url), 'http://localhost').searchParams.get('page')
        return jsonResponse(200, {
          data: [{ ...issue, _id: `${issue._id}-${page}`, title: `Issue page ${page}` }],
          meta: { page: Number(page), limit: 10, total: 11, totalPages: 2 },
        })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const actor = userEvent.setup()
    renderApp()

    expect(await screen.findByText('Issue page 1')).toBeInTheDocument()
    await actor.click(screen.getByRole('button', { name: /next/i }))
    expect(await screen.findByText('Issue page 2')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('page=2'))).toBe(true)
  })

  it('validates issue creation, creates an issue, and confirms deletion', async () => {
    const fetchMock = setupFetch(async (url, options = {}) => {
      if (url === '/api/auth/me') return jsonResponse(200, { user })
      if (url === '/api/issues' && options.method === 'POST') {
        return jsonResponse(201, { data: { ...issue, ...JSON.parse(options.body), _id: issue._id } })
      }
      if (url === `/api/issues/${issue._id}` && (!options.method || options.method === 'GET')) {
        return jsonResponse(200, { data: issue })
      }
      if (url === `/api/issues/${issue._id}` && options.method === 'PATCH') {
        return jsonResponse(200, { data: { ...issue, ...JSON.parse(options.body) } })
      }
      if (url === `/api/issues/${issue._id}` && options.method === 'DELETE') {
        return noContentResponse
      }
      if (String(url).startsWith('/api/issues')) {
        return jsonResponse(200, { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const actor = userEvent.setup()
    renderApp('/issues/new')

    await actor.click(await screen.findByRole('button', { name: 'Create issue' }))
    expect(await screen.findByText('Enter a title')).toBeInTheDocument()

    await actor.type(screen.getByLabelText('Title'), 'Search regression')
    await actor.click(screen.getByRole('button', { name: 'Create issue' }))
    expect(await screen.findByRole('heading', { name: issue.title })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/issues',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )

    await actor.click(await screen.findByRole('link', { name: 'Edit' }))
    await actor.selectOptions(await screen.findByLabelText('Status'), 'resolved')
    await actor.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => {
      expect(screen.getByText('Issue saved successfully.')).toBeInTheDocument()
    })

    await actor.click(await screen.findByRole('button', { name: /delete/i }))
    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument()
    await actor.click(within(dialog).getByRole('button', { name: 'Delete issue' }))
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Issue deleted.')
    })
  })
})
