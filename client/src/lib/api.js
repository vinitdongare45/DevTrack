export class ApiError extends Error {
  constructor(message, { status, details } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

export class RequestAbortedError extends Error {
  constructor() {
    super('Request cancelled')
    this.name = 'AbortError'
  }
}

let sessionGeneration = 0

export const getSessionGeneration = () => sessionGeneration
export const advanceSessionGeneration = () => {
  sessionGeneration += 1
  return sessionGeneration
}

const request = async (path, options = {}) => {
  const headers = new Headers(options.headers)
  let body = options.body
  const { signal } = options
  const requestGeneration = sessionGeneration
  const isProtectedRequest =
    path === '/api/auth/me' ||
    path.startsWith('/api/issues') ||
    path.startsWith('/api/analytics')
  if (body !== undefined && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(path, {
      ...options,
      headers,
      body,
      credentials: 'include',
    })
  } catch (error) {
    if (signal?.aborted || error.name === 'AbortError') {
      throw new RequestAbortedError()
    }
    throw new ApiError('Unable to connect. Check your connection and try again.')
  }

  if (signal?.aborted) throw new RequestAbortedError()

  if (response.status === 204) {
    return null
  }

  const payload = await response.json().catch(() => null)
  if (signal?.aborted) throw new RequestAbortedError()
  if (!response.ok) {
    if (
      response.status === 401 &&
      isProtectedRequest &&
      requestGeneration === sessionGeneration &&
      !signal?.aborted &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new CustomEvent('devtrack:unauthorized', {
        detail: { sessionGeneration: requestGeneration },
      }))
    }
    throw new ApiError(payload?.message || 'Something went wrong.', {
      status: response.status,
      details: payload?.details,
    })
  }
  return payload
}

const queryString = (params = {}) => {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  })
  const serialized = search.toString()
  return serialized ? `?${serialized}` : ''
}

export const api = {
  request,
  auth: {
    me: () => request('/api/auth/me'),
    login: (body) => request('/api/auth/login', { method: 'POST', body }),
    register: (body) => request('/api/auth/register', { method: 'POST', body }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
  },
  issues: {
    list: (params, options) => request(`/api/issues${queryString(params)}`, options),
    get: (id) => request(`/api/issues/${encodeURIComponent(id)}`),
    create: (body) => request('/api/issues', { method: 'POST', body }),
    update: (id, body) =>
      request(`/api/issues/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
    delete: (id) =>
      request(`/api/issues/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },
  analytics: {
    summary: (options) => request('/api/analytics/summary', options),
  },
}
