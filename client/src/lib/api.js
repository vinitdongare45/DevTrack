export class ApiError extends Error {
  constructor(message, { status, details } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

const request = async (path, options = {}) => {
  const headers = new Headers(options.headers)
  let body = options.body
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
  } catch {
    throw new ApiError('Unable to connect. Check your connection and try again.')
  }

  if (response.status === 204) {
    return null
  }

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('devtrack:unauthorized'))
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
    list: (params) => request(`/api/issues${queryString(params)}`),
    get: (id) => request(`/api/issues/${encodeURIComponent(id)}`),
    create: (body) => request('/api/issues', { method: 'POST', body }),
    update: (id, body) =>
      request(`/api/issues/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
    delete: (id) =>
      request(`/api/issues/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },
  analytics: {
    summary: () => request('/api/analytics/summary'),
  },
}
