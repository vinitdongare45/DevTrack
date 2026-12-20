import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createRateLimiter } from '../middleware/authRateLimit.js'

const { default: app } = await import('../app.js')

let server
let baseUrl

const invokeLimiter = (limiter, address, forwardedFor = '') =>
  new Promise((resolve) => {
    const response = {
      headers: {},
      set(name, value) {
        this.headers[name] = value
        return this
      },
      status(statusCode) {
        this.statusCode = statusCode
        return this
      },
      json(body) {
        resolve({
          status: this.statusCode,
          body,
          retryAfter: this.headers['Retry-After'],
        })
      },
    }

    limiter(
      { socket: { remoteAddress: address }, headers: { 'x-forwarded-for': forwardedFor } },
      response,
      () => resolve({ next: true }),
    )
  })

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})

test('auth rate limiter returns 429 with Retry-After and ignores forwarded IP headers', async () => {
  const limiter = createRateLimiter({
    limit: 1,
    windowMs: 10000,
    now: () => 1000,
  })

  assert.deepEqual(await invokeLimiter(limiter, '192.0.2.1', '198.51.100.1'), { next: true })
  const limited = await invokeLimiter(limiter, '192.0.2.1', '203.0.113.1')
  assert.equal(limited.status, 429)
  assert.equal(limited.retryAfter, '10')
  assert.match(limited.body.message, /too many authentication attempts/i)
})

test('auth rate limiter bounds entries and expires old windows', async () => {
  let timestamp = 0
  const limiter = createRateLimiter({
    limit: 1,
    windowMs: 1000,
    maxEntries: 1,
    now: () => timestamp,
  })

  assert.deepEqual(await invokeLimiter(limiter, '192.0.2.1'), { next: true })
  const atCapacity = await invokeLimiter(limiter, '192.0.2.2')
  assert.equal(atCapacity.status, 429)
  assert.equal(atCapacity.retryAfter, '1')

  timestamp = 1000
  assert.deepEqual(await invokeLimiter(limiter, '192.0.2.2'), { next: true })
})

test('oversized JSON requests return a consistent 413 response', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'large@example.com', password: 'a'.repeat(110000) }),
  })

  assert.equal(response.status, 413)
  assert.deepEqual(await response.json(), { message: 'Request body too large' })
})
