import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
// The full suite shares a process. Keep this temporary server's URL out of the app-client contract tests.
import { getAccessToken, http, setBaseUrl, setTokens } from '../../src/api/client.js?deadline-test'

test('library requests time out after headers and during shared login refresh, then can recover', async () => {
  let refreshResponds = false
  const refreshStarted = Promise.withResolvers()
  const resumeRefresh = Promise.withResolvers()
  const server = createServer(async (request, response) => {
    if (request.url === '/slow-catalog') {
      response.writeHead(200, { 'Content-Type': 'application/json' })
      response.write('{"ok":true,')
      return
    }
    if (request.url === '/auth/refresh') {
      refreshStarted.resolve()
      await resumeRefresh.promise
      if (refreshResponds) response.end(JSON.stringify({ ok: true, data: { tokens: { accessToken: 'new', refreshToken: 'r' } } }))
      return
    }
    if (request.headers.authorization === 'Bearer new') response.end(JSON.stringify({ ok: true, data: { lessons: [] } }))
    else response.writeHead(401).end('{}')
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  setBaseUrl(`http://127.0.0.1:${server.address().port}`)
  setTokens({ accessToken: 'old', refreshToken: 'r' })
  try {
    await assert.rejects(http.get('/slow-catalog', { timeoutMs: 120 }), { code: 'TIMEOUT' })
    const first = assert.rejects(http.get('/library', { timeoutMs: 150 }), { code: 'TIMEOUT' })
    await refreshStarted.promise
    await first
    assert.equal(getAccessToken(), 'old')
    refreshResponds = true
    resumeRefresh.resolve()
    assert.deepEqual(await http.get('/library', { timeoutMs: 2000 }), { lessons: [] })
    assert.equal(getAccessToken(), 'new')
  } finally {
    resumeRefresh.resolve()
    setTokens(null)
    setBaseUrl(null)
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
})
