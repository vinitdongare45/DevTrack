import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import app from '../app.js'

let server
let baseUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

test('GET /api/health returns the service status', async () => {
  const response = await fetch(`${baseUrl}/api/health`)

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
})

test('unknown routes use the centralized not-found response', async () => {
  const response = await fetch(`${baseUrl}/api/not-found?token=secret`)
  const body = await response.json()

  assert.equal(response.status, 404)
  assert.equal(body.message, 'Not found')
  assert.doesNotMatch(JSON.stringify(body), /secret/)
})
