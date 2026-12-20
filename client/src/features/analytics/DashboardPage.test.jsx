import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import { AuthProvider } from '../auth/AuthProvider'

const user = {
  _id: '65a000000000000000000001',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
}

const summary = {
  totalIssues: 5,
  statusCounts: { open: 1, 'in-progress': 1, resolved: 2, closed: 1 },
  priorityCounts: { low: 0, medium: 2, high: 2, critical: 1 },
  completionRate: 60,
  recentlyUpdated: [{
    _id: '65a000000000000000000010',
    title: 'Recent dashboard issue',
    status: 'resolved',
    priority: 'high',
    updatedAt: '2026-01-02T10:00:00.000Z',
  }],
}

const emptySummary = {
  totalIssues: 0,
  statusCounts: { open: 0, 'in-progress': 0, resolved: 0, closed: 0 },
  priorityCounts: { low: 0, medium: 0, high: 0, critical: 0 },
  completionRate: 0,
  recentlyUpdated: [],
}

const jsonResponse = (status, data) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
})

const renderApp = (path = '/dashboard') =>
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

describe('analytics dashboard', () => {
  it('renders actual summary values, accessible chart text, and recent issue links', async () => {
    const fetchMock = setupFetch(async (url, options) => {
      if (url === '/api/auth/me') return jsonResponse(200, { user })
      if (url === '/api/analytics/summary') {
        expect(options.credentials).toBe('include')
        return jsonResponse(200, { data: summary })
      }
      if (String(url).startsWith('/api/issues/')) {
        return jsonResponse(200, { data: {} })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderApp()

    expect(await screen.findByRole('heading', { name: 'Dashboard' }, { timeout: 5000 })).toBeInTheDocument()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/analytics/summary',
      expect.objectContaining({ credentials: 'include' }),
    ))
    expect(screen.getByText('5', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('60.0%')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Status counts: open: 1, in progress: 1, resolved: 2, closed: 1/i })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Priority counts: low: 0, medium: 2, high: 2, critical: 1/i })).toBeInTheDocument()
    const statusLegend = screen.getByRole('list', { name: 'Status chart legend' })
    expect(statusLegend).toHaveTextContent('open1')
    expect(statusLegend.closest('[role="img"]')).toBeNull()
    expect(screen.getByRole('link', { name: /Recent dashboard issue/i })).toHaveAttribute(
      'href',
      `/issues/${summary.recentlyUpdated[0]._id}`,
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/analytics/summary',
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('renders zero metrics and an empty recent list without fabricated values', async () => {
    setupFetch(async (url) => {
      if (url === '/api/auth/me') return jsonResponse(200, { user })
      if (url === '/api/analytics/summary') return jsonResponse(200, { data: emptySummary })
      throw new Error(`Unexpected request: ${url}`)
    })
    renderApp()

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByText('No issues have been created yet.')).toBeInTheDocument()
    expect(screen.getByText('0.0%')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Status counts: open: 0, in progress: 0, resolved: 0, closed: 0/i })).toBeInTheDocument()
    expect(screen.getAllByText('No issues to chart yet.')).toHaveLength(2)
    const priorityChart = screen.getByRole('img', { name: /Priority counts: low: 0, medium: 0, high: 0, critical: 0/i })
    expect(priorityChart).toHaveTextContent('No issues to chart yet.')
    expect(screen.getByRole('list', { name: 'Status chart legend' })).toHaveTextContent('closed0')
    expect(screen.queryByText('Recent dashboard issue')).not.toBeInTheDocument()
  })

  it('shows API errors and retries the analytics request', async () => {
    let attempts = 0
    const fetchMock = setupFetch(async (url) => {
      if (url === '/api/auth/me') return jsonResponse(200, { user })
      if (url === '/api/analytics/summary') {
        attempts += 1
        if (attempts === 1) return jsonResponse(500, { message: 'Analytics unavailable' })
        return jsonResponse(200, { data: summary })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const actor = userEvent.setup()
    renderApp()

    expect(await screen.findByRole('alert')).toHaveTextContent('Analytics unavailable')
    await actor.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByText('60.0%')).toBeInTheDocument()
    await waitFor(() => {
      expect(fetchMock.mock.calls.filter(([url]) => url === '/api/analytics/summary')).toHaveLength(2)
    })
  })

  it('protects dashboard navigation when there is no authenticated session', async () => {
    setupFetch(async () => jsonResponse(401, { message: 'Authentication required' }))
    renderApp()

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument()
  })
})
