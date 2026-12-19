import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'

process.env.JWT_SECRET = 'issue-tests-only-secret-with-more-than-32-bytes'
process.env.JWT_EXPIRES_IN = '900'
process.env.CLIENT_ORIGIN = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../app.js')
const { default: User } = await import('../models/User.js')
const { default: Issue } = await import('../models/Issue.js')

let mongo
let server
let baseUrl
let reporterSession
let assigneeSession

const origin = process.env.CLIENT_ORIGIN

const request = async (
  path,
  { method = 'GET', body, cookie = reporterSession?.cookie, headers = {}, noOrigin = false } = {},
) => {
  const requestHeaders = { ...headers }
  if (method !== 'GET' && method !== 'HEAD' && !requestHeaders.origin && !noOrigin) {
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

const register = async (name, email) => {
  const response = await request('/api/auth/register', {
    method: 'POST',
    body: { name, email, password: 'a-secure-test-password' },
    cookie: null,
  })
  assert.equal(response.status, 201)
  return {
    user: (await response.json()).user,
    cookie: response.headers.get('set-cookie').split(';')[0],
  }
}

const createIssue = async (body, cookie) =>
  request('/api/issues', { method: 'POST', body, cookie })

const query = (params) => new URLSearchParams(params).toString()

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { dbName: 'devtrack_issues_test' },
  })
  await mongoose.connect(mongo.getUri())
  await Issue.init()
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`

  reporterSession = await register('Issue Reporter', 'reporter@example.com')
  assigneeSession = await register('Issue Assignee', 'assignee@example.com')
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

test('issue endpoints require authentication and mutations require an allowed origin', async () => {
  const unauthenticated = await request('/api/issues', { cookie: null })
  assert.equal(unauthenticated.status, 401)

  const missingOrigin = await request('/api/issues', {
    method: 'POST',
    body: { title: 'No origin' },
    noOrigin: true,
  })
  assert.equal(missingOrigin.status, 403)

  const untrustedOrigin = await request('/api/issues', {
    method: 'POST',
    body: { title: 'Bad origin' },
    headers: { origin: 'https://attacker.example' },
  })
  assert.equal(untrustedOrigin.status, 403)
})

test('create/read/update/delete use safe populated users and return expected status codes', async () => {
  const created = await createIssue(
    {
      title: 'CRUD sample',
      description: 'Initial report',
      priority: 'high',
      assignee: assigneeSession.user._id,
    },
    reporterSession.cookie,
  )
  assert.equal(created.status, 201)
  const createdBody = await created.json()
  const issue = createdBody.data
  assert.equal(issue.reporter._id, reporterSession.user._id)
  assert.equal(issue.assignee._id, assigneeSession.user._id)
  assert.deepEqual(Object.keys(issue.reporter).sort(), ['_id', 'email', 'name'])
  assert.deepEqual(Object.keys(issue.assignee).sort(), ['_id', 'email', 'name'])
  assert.equal(issue.status, 'open')
  assert.equal(issue.priority, 'high')
  assert.equal('passwordHash' in issue.reporter, false)
  assert.equal('tokenVersion' in issue.reporter, false)

  const fetched = await request(`/api/issues/${issue._id}`)
  assert.equal(fetched.status, 200)
  assert.equal((await fetched.json()).data._id, issue._id)

  const updated = await request(`/api/issues/${issue._id}`, {
    method: 'PATCH',
    body: { status: 'in-progress', priority: 'critical' },
  })
  assert.equal(updated.status, 200)
  const updatedBody = (await updated.json()).data
  assert.equal(updatedBody.status, 'in-progress')
  assert.equal(updatedBody.priority, 'critical')

  const removed = await request(`/api/issues/${issue._id}`, { method: 'DELETE' })
  assert.equal(removed.status, 204)
  assert.equal(await removed.text(), '')

  const missing = await request(`/api/issues/${issue._id}`)
  assert.equal(missing.status, 404)
})

test('create/update reject spoofing, unknown fields, empty updates, and invalid enums', async () => {
  const spoofed = await createIssue({
    title: 'Spoofed reporter',
    reporter: assigneeSession.user._id,
  })
  assert.equal(spoofed.status, 400)

  const unknown = await createIssue({ title: 'Unknown field', unexpected: true })
  assert.equal(unknown.status, 400)

  const invalidEnum = await createIssue({ title: 'Bad status', status: 'blocked' })
  assert.equal(invalidEnum.status, 400)

  const valid = await createIssue({ title: 'Cannot mass assign' })
  const validId = (await valid.json()).data._id
  const emptyUpdate = await request(`/api/issues/${validId}`, {
    method: 'PATCH',
    body: {},
  })
  assert.equal(emptyUpdate.status, 400)

  const protectedUpdate = await request(`/api/issues/${validId}`, {
    method: 'PATCH',
    body: { reporter: assigneeSession.user._id },
  })
  assert.equal(protectedUpdate.status, 400)
  const unchanged = await Issue.findById(validId)
  assert.equal(unchanged.reporter.toString(), reporterSession.user._id)
})

test('invalid IDs, missing issues, and missing assignee users return 400 or 404', async () => {
  const invalidId = await request('/api/issues/not-an-object-id')
  assert.equal(invalidId.status, 400)

  const missingId = new mongoose.Types.ObjectId().toString()
  const missingIssue = await request(`/api/issues/${missingId}`)
  assert.equal(missingIssue.status, 404)

  const missingAssignee = await createIssue({
    title: 'Unknown assignee',
    assignee: new mongoose.Types.ObjectId().toString(),
  })
  assert.equal(missingAssignee.status, 404)

  const validIssueResponse = await createIssue({
    title: 'Update missing assignee',
    assignee: assigneeSession.user._id,
  })
  const validIssue = (await validIssueResponse.json()).data
  const updateMissingAssignee = await request(`/api/issues/${validIssue._id}`, {
    method: 'PATCH',
    body: { assignee: missingId },
  })
  assert.equal(updateMissingAssignee.status, 404)
  const clearAssignee = await request(`/api/issues/${validIssue._id}`, {
    method: 'PATCH',
    body: { assignee: null },
  })
  assert.equal(clearAssignee.status, 200)
  assert.equal((await clearAssignee.json()).data.assignee, null)
})

test('list supports text search, status/priority/assignee filters, sorting, and pagination', async () => {
  await Issue.deleteMany({})
  const fixtures = [
    { title: 'Zebra search token', description: 'unique searchable alpha', status: 'open', priority: 'low' },
    { title: 'Another issue', description: 'zebra search token in details', status: 'resolved', priority: 'critical', assignee: assigneeSession.user._id },
    { title: 'Third matching issue', description: 'ordinary text', status: 'open', priority: 'critical', assignee: assigneeSession.user._id },
    { title: 'Fourth issue', description: 'ordinary text', status: 'closed', priority: 'medium' },
    { title: 'Fifth issue', description: 'ordinary text', status: 'in-progress', priority: 'high' },
  ]
  for (const fixture of fixtures) {
    const response = await createIssue(fixture)
    assert.equal(response.status, 201)
  }

  const defaultList = await request('/api/issues')
  assert.equal(defaultList.status, 200)
  const defaultBody = await defaultList.json()
  assert.equal(defaultBody.meta.page, 1)
  assert.equal(defaultBody.meta.limit, 10)
  assert.equal(defaultBody.meta.total, 5)
  assert.equal(defaultBody.meta.totalPages, 1)
  assert.equal(defaultBody.data.length, 5)

  const search = await request(`/api/issues?${query({ q: 'zebra' })}`)
  const searchBody = await search.json()
  assert.equal(searchBody.meta.total, 2)
  assert.ok(searchBody.data.some((item) => item.title.includes('Zebra')))
  assert.ok(searchBody.data.some((item) => item.description.includes('zebra')))

  const filtered = await request(
    `/api/issues?${query({
      status: 'open',
      priority: 'critical',
      assignee: assigneeSession.user._id,
    })}`,
  )
  const filteredBody = await filtered.json()
  assert.equal(filteredBody.meta.total, 1)
  assert.equal(filteredBody.data[0].title, 'Third matching issue')

  const sorted = await request(`/api/issues?${query({ sortBy: 'title', sortOrder: 'asc' })}`)
  const sortedTitles = (await sorted.json()).data.map((item) => item.title)
  assert.deepEqual(sortedTitles, [...sortedTitles].sort((a, b) => a.localeCompare(b)))

  const paged = await request(`/api/issues?${query({ page: '2', limit: '2' })}`)
  const pagedBody = await paged.json()
  assert.equal(pagedBody.meta.page, 2)
  assert.equal(pagedBody.meta.limit, 2)
  assert.equal(pagedBody.meta.total, 5)
  assert.equal(pagedBody.meta.totalPages, 3)
  assert.equal(pagedBody.data.length, 2)

  const capped = await request(`/api/issues?${query({ limit: '100' })}`)
  assert.equal((await capped.json()).meta.limit, 100)
})

test('sorting uses issue ID as a stable tie-breaker', async () => {
  const first = await createIssue({ title: 'Same title' })
  const second = await createIssue({ title: 'Same title' })
  const firstId = (await first.json()).data._id
  const secondId = (await second.json()).data._id

  const response = await request(
    `/api/issues?${query({ sortBy: 'title', sortOrder: 'asc' })}`,
  )
  const issues = (await response.json()).data
  const matchingIds = issues
    .filter((issue) => issue.title === 'Same title')
    .map((issue) => issue._id)

  assert.deepEqual(matchingIds, [firstId, secondId].sort())
})

test('query validation rejects invalid enums, limits, IDs, unknown fields, and injection-shaped input', async () => {
  for (const search of [
    '?status=blocked',
    '?limit=101',
    '?page=0',
    '?assignee=invalid',
    '?sortBy=passwordHash',
    '?sortOrder=sideways',
    '?q=%22',
    '?page=9007199254740991&limit=100',
    '?unexpected=true',
    '?q%5B%24where%5D=this',
  ]) {
    const response = await request(`/api/issues${search}`)
    assert.equal(response.status, 400, search)
  }

  const invalidAssigneeFilter = await request(
    `/api/issues?${query({ assignee: new mongoose.Types.ObjectId().toString() })}`,
  )
  assert.equal(invalidAssigneeFilter.status, 200)
  assert.equal((await invalidAssigneeFilter.json()).meta.total, 0)

  const textOperators = await request(
    `/api/issues?${query({ q: '"zebra" -search' })}`,
  )
  assert.equal(textOperators.status, 200)
})

