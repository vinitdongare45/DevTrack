import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'

process.env.JWT_SECRET = 'analytics-tests-only-secret-more-than-32-bytes'
process.env.JWT_EXPIRES_IN = '900'
process.env.CLIENT_ORIGIN = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../app.js')
const { default: User } = await import('../models/User.js')
const { default: Issue } = await import('../models/Issue.js')

let mongo
let server
let baseUrl
let userCookie

const send = async (path, cookie = userCookie) => {
  const headers = {}
  if (cookie) headers.cookie = cookie
  return fetch(`${baseUrl}${path}`, { headers })
}

const register = async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: process.env.CLIENT_ORIGIN,
    },
    body: JSON.stringify({
      name: 'Analytics User',
      email: 'analytics@example.com',
      password: 'a-secure-test-password',
    }),
  })
  assert.equal(response.status, 201)
  userCookie = response.headers.get('set-cookie').split(';')[0]
}

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { dbName: 'devtrack_analytics_test' },
  })
  await mongoose.connect(mongo.getUri())
  await Issue.init()
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
  await register()
})

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
  await mongoose.disconnect()
  if (mongo) await mongo.stop()
})

test('analytics endpoint requires authentication', async () => {
  const response = await send('/api/analytics/summary', null)
  assert.equal(response.status, 401)
})

test('empty shared workspace returns zeros and no recent updates', async () => {
  const response = await send('/api/analytics/summary')
  assert.equal(response.status, 200)
  assert.deepEqual((await response.json()).data, {
    totalIssues: 0,
    statusCounts: { open: 0, 'in-progress': 0, resolved: 0, closed: 0 },
    priorityCounts: { low: 0, medium: 0, high: 0, critical: 0 },
    completionRate: 0,
    recentlyUpdated: [],
  })
})

test('summary counts statuses and priorities and calculates completion rate', async () => {
  const user = await User.findOne({ email: 'analytics@example.com' })
  const rows = [
    { status: 'open', priority: 'low' },
    { status: 'in-progress', priority: 'medium' },
    { status: 'resolved', priority: 'high' },
    { status: 'closed', priority: 'critical' },
    { status: 'closed', priority: 'critical' },
    { status: 'open', priority: 'high' },
  ]
  await Issue.insertMany(rows.map((row) => ({
    ...row,
    title: `Issue ${row.status} ${row.priority}`,
    description: 'Analytics integration test',
    reporter: user._id,
  })))

  const response = await send('/api/analytics/summary')
  const { data } = await response.json()
  assert.equal(response.status, 200)
  assert.equal(data.totalIssues, 6)
  assert.deepEqual(data.statusCounts, {
    open: 2,
    'in-progress': 1,
    resolved: 1,
    closed: 2,
  })
  assert.deepEqual(data.priorityCounts, {
    low: 1,
    medium: 1,
    high: 2,
    critical: 2,
  })
  assert.equal(data.completionRate, 50)
})

test('recently updated returns five safe issue records in deterministic order', async () => {
  await Issue.deleteMany({})
  const user = await User.findOne({ email: 'analytics@example.com' })
  const records = Array.from({ length: 7 }, (_, index) => ({
    title: `Recent issue ${index + 1}`,
    description: 'Must not appear in analytics response',
    status: 'open',
    priority: 'medium',
    reporter: user._id,
    updatedAt: new Date(Date.UTC(2026, 0, index + 1)),
  }))
  const inserted = await Issue.insertMany(records)

  const response = await send('/api/analytics/summary')
  const { data } = await response.json()
  assert.equal(data.recentlyUpdated.length, 5)
  assert.deepEqual(
    data.recentlyUpdated.map((issue) => issue.title),
    ['Recent issue 7', 'Recent issue 6', 'Recent issue 5', 'Recent issue 4', 'Recent issue 3'],
  )
  for (const issue of data.recentlyUpdated) {
    assert.deepEqual(
      Object.keys(issue).sort(),
      ['_id', 'priority', 'status', 'title', 'updatedAt'].sort(),
    )
    assert.equal('description' in issue, false)
    assert.equal('reporter' in issue, false)
    assert.equal('passwordHash' in issue, false)
    assert.equal('tokenVersion' in issue, false)
  }

  await Issue.deleteMany({ _id: { $in: inserted.map(({ _id }) => _id) } })
})
