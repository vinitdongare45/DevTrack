import { afterEach, describe, expect, it, vi } from 'vitest'
import { advanceSessionGeneration, ApiError, api } from './api'

const unauthorizedResponse = {
  ok: false,
  status: 401,
  json: async () => ({ message: 'Authentication required' }),
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('centralized API client', () => {
  it('does not treat invalid login credentials as an expired protected session', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => unauthorizedResponse))
    const dispatch = vi.spyOn(window, 'dispatchEvent')

    await expect(api.auth.login({ email: 'user@example.com', password: 'wrong-password' }))
      .rejects.toMatchObject({ name: 'ApiError', status: 401 })
    expect(dispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'devtrack:unauthorized' }),
    )
  })

  it('dispatches unauthorized for a live protected 401', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => unauthorizedResponse))
    const dispatch = vi.spyOn(window, 'dispatchEvent')

    await expect(api.issues.list({})).rejects.toBeInstanceOf(ApiError)
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'devtrack:unauthorized' }),
    )
  })

  it('classifies cancellation separately and suppresses stale unauthorized events', async () => {
    let resolveResponse
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => {
      resolveResponse = resolve
    })))
    const dispatch = vi.spyOn(window, 'dispatchEvent')
    const controller = new AbortController()
    const pending = api.issues.list({}, { signal: controller.signal })

    controller.abort()
    resolveResponse(unauthorizedResponse)

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(dispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'devtrack:unauthorized' }),
    )
  })

  it('does not expire a newer session when a non-cancellable issue request returns 401', async () => {
    let resolveResponse
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => {
      resolveResponse = resolve
    })))
    const dispatch = vi.spyOn(window, 'dispatchEvent')
    const pending = api.issues.get('65a000000000000000000010')

    advanceSessionGeneration()
    resolveResponse(unauthorizedResponse)

    await expect(pending).rejects.toMatchObject({ name: 'ApiError', status: 401 })
    expect(dispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'devtrack:unauthorized' }),
    )
  })
})
