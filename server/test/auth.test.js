import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'

process.env.JWT_SECRET = 'test-only-secret-that-is-long-enough-for-hmac'
process.env.JWT_EXPIRES_IN = '900'
process.env.CLIENT_ORIGIN = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../app.js')
const { default: User } = await import('../models/User.js')
const { default: Issue } = await import('../models/Issue.js')

let mongo
let server
let baseUrl

const origin = process.env.CLIENT_ORIGIN

const send = async (
  path,
  { method = 'GET', body, cookie, headers = {}, noOrigin = false } = {},
) => {
  const requestHeaders = { ...headers }
  if (
    method !== 'GET' &&
    method !== 'HEAD' &&
    !requestHeaders.origin &&
    !noOrigin
  ) {
    requestHeaders.origin = origin
  }
  if (body !== undefined) {
    requestHeaders['content-type'] = 'application/json'
  }
  if (cookie) {
    requestHeaders.cookie = cookie
  }

  return fetch(`${baseUrl}${path}`, {
    method,
    headers: requestHeaders,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

const cookieFrom = (response) => response.headers.get('set-cookie')?.split(';')[0]

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { dbName: 'devtrack_auth_test' },
  })
  await mongoose.connect(mongo.getUri())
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
  await mongoose.disconnect()
  if (mongo) {
    await mongo.stop()
  }
})

test('register normalizes email, hashes the password, and returns a safe user cookie', async () => {
  const response = await send('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Test User',
      email: '  Test.User@Example.com ',
      password: 'a-secure-test-password',
    },
  })
  const body = await response.json()
  const cookie = response.headers.get('set-cookie')
  const savedUser = await User.findById(body.user._id).select('+passwordHash')

  assert.equal(response.status, 201)
  assert.equal(body.user.email, 'test.user@example.com')
  assert.equal('passwordHash' in body.user, false)
  assert.equal('tokenVersion' in body.user, false)
  assert.equal(
    await bcrypt.compare('a-secure-test-password', savedUser.passwordHash),
    true,
  )
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /SameSite=Lax/i)
  assert.doesNotMatch(cookie, /;\s*Secure/i)

  const meResponse = await send('/api/auth/me', { cookie: cookieFrom(response) })
  assert.equal(meResponse.status, 200)
  assert.equal((await meResponse.json()).user._id, body.user._id)
})

test('registration rejects invalid input and duplicate normalized email', async () => {
  const invalid = await send('/api/auth/register', {
    method: 'POST',
    body: { name: 'X', email: 'not-an-email', password: 'short' },
  })
  assert.equal(invalid.status, 400)
  assert.ok((await invalid.json()).details.length > 0)

  const duplicate = await send('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Another User',
      email: 'TEST.USER@example.com',
      password: 'another-secure-password',
    },
  })
  assert.equal(duplicate.status, 409)
  assert.equal((await duplicate.json()).message, 'An account with this email already exists')
})

test('login accepts valid credentials and rejects invalid credentials generically', async () => {
  const success = await send('/api/auth/login', {
    method: 'POST',
    body: { email: 'TEST.USER@example.com', password: 'a-secure-test-password' },
  })
  const successBody = await success.json()
  assert.equal(success.status, 200)
  assert.equal('passwordHash' in successBody.user, false)
  assert.match(success.headers.get('set-cookie'), /HttpOnly/i)
  assert.match(success.headers.get('set-cookie'), /SameSite=Lax/i)

  const wrongPassword = await send('/api/auth/login', {
    method: 'POST',
    body: { email: 'test.user@example.com', password: 'wrong-password' },
  })
  const unknownEmail = await send('/api/auth/login', {
    method: 'POST',
    body: { email: 'unknown@example.com', password: 'wrong-password' },
  })
  assert.equal(wrongPassword.status, 401)
  assert.equal(unknownEmail.status, 401)
  assert.deepEqual(await wrongPassword.json(), await unknownEmail.json())
})

test('unsafe auth requests require a matching origin and production cookies are Secure', async () => {
  const blocked = await send('/api/auth/logout', {
    method: 'POST',
    noOrigin: true,
  })
  assert.equal(blocked.status, 403)

  const crossOrigin = await send('/api/auth/logout', {
    method: 'POST',
    headers: { origin: 'https://attacker.example' },
  })
  assert.equal(crossOrigin.status, 403)

  const previousEnvironment = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  try {
    const response = await send('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Production Cookie User',
        email: 'secure-cookie@example.com',
        password: 'a-secure-test-password',
      },
    })
    assert.equal(response.status, 201)
    assert.match(response.headers.get('set-cookie'), /;\s*Secure/i)
  } finally {
    process.env.NODE_ENV = previousEnvironment
  }
})

test('logout clears the auth cookie', async () => {
  const registration = await send('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Logout User',
      email: 'logout-user@example.com',
      password: 'a-secure-test-password',
    },
  })
  const cookie = cookieFrom(registration)
  const response = await send('/api/auth/logout', { method: 'POST', cookie })
  assert.equal(response.status, 204)
  assert.match(response.headers.get('set-cookie'), /devtrack_token=/)
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i)

  const revokedTokenResponse = await send('/api/auth/me', { cookie })
  assert.equal(revokedTokenResponse.status, 401)

  const anonymousLogout = await send('/api/auth/logout', { method: 'POST' })
  assert.equal(anonymousLogout.status, 204)
})

test('missing, malformed, and expired JWT cookies are unauthorized', async () => {
  const missing = await send('/api/auth/me')
  assert.equal(missing.status, 401)

  const malformed = await send('/api/auth/me', {
    cookie: 'devtrack_token=not-a-jwt',
  })
  assert.equal(malformed.status, 401)

  const user = await User.findOne({ email: 'test.user@example.com' })
  const expiredToken = jwt.sign({}, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(user._id),
    audience: 'devtrack-api',
    issuer: 'devtrack',
    expiresIn: -1,
  })
  const expired = await send('/api/auth/me', {
    cookie: `devtrack_token=${expiredToken}`,
  })
  assert.equal(expired.status, 401)
})

test('issue model has required user references and controlled status and priority values', async () => {
  const user = await User.findOne({ email: 'test.user@example.com' })
  const issue = new Issue({
    title: 'Model smoke test',
    reporter: user._id,
    assignee: user._id,
  })
  await issue.validate()

  assert.equal(issue.status, 'open')
  assert.equal(issue.priority, 'medium')
  assert.equal(issue.reporter.toString(), user._id.toString())
  assert.equal(issue.assignee.toString(), user._id.toString())
})

