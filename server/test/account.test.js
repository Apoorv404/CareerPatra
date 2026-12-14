import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { postgresPool, postgresStore } from '../src/postgres.js'
import { createApi } from '../src/api.js'
import { emptyDraft } from '../../shared/draft.js'

async function testStore() {
  const pool = postgresPool()
  const client = await pool.connect()
  // All requests in a test share a single rollback-only transaction.
  let pending = Promise.resolve()
  const store = postgresStore({
    query(sql, args) {
      pending = pending.then(() => client.query(sql, args))
      return pending
    },
  })
  store.close = async () => {
    try {
      await client.query('ROLLBACK')
    } finally {
      client.release(true)
      await pool.end()
    }
  }
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ')
    assert.deepEqual(await store.stats(), { registeredUsers: 0, resumesGenerated: 0 },
      'Use an empty Supabase test project')
    return store
  } catch (error) {
    await store.close()
    throw error
  }
}

async function fixture(t, makePdf) {
  const db = process.argv.includes('--postgres') ? await testStore() : undefined
  const api = createApi(':memory:', makePdf, db)
  const server = api.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    server.close()
    await api.locals.db.close()
  })
  return async (path, body, cookie = '', expected = 200, filename) => {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/' + path, {
      method: { session: 'GET', stats: 'GET', resume: 'PUT', account: 'DELETE' }[path] ?? 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CareerPatra': '1', Cookie: cookie },
      body: JSON.stringify(body),
    })
    if (response.headers.get('content-type') === 'application/pdf') {
      assert.equal(response.status, expected)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      const disposition = response.headers.get('content-disposition')
      assert.match(disposition, /^attachment; filename=.*Resume\.pdf/)
      if (filename) assert.equal(disposition, 'attachment; filename=' + filename)
      return response.text()
    }
    const data = await response.json()
    assert.equal(response.status, expected, JSON.stringify(data))
    return { ...data, cookie: response.headers.get('set-cookie')?.split(';')[0] }
  }
}

const credentials = { email: 'isha@example.com', password: 'fictional-password-123' }

test('account deletion requires the current owner and password and ends every session', async t => {
  const call = await fixture(t, async () => Buffer.from('%PDF'))
  const first = await call('signup', credentials)
  const second = await call('login', credentials)
  const other = await call('signup', { ...credentials, email: 'other@example.com' })
  const accountId = first.account.id
  const payload = { accountId, password: credentials.password }
  const save = { accountId, version: 0, draft: emptyDraft('Isha'), font: 'Inter' }
  await call('resume', save, first.cookie)
  await call('resume/pdf', { accountId, version: 1 }, first.cookie)
  await call('account', payload, '', 401)
  await call('account', payload, other.cookie, 403)
  await call('account', { accountId }, first.cookie, 400)
  await call('account', { accountId, password: 'wrong-password' }, first.cookie, 403)
  assert.equal((await call('session', undefined, second.cookie)).resume.draft.contact.name, 'Isha')
  const deleted = await call('account', payload, first.cookie)
  assert.equal(deleted.account, null)
  assert.equal(deleted.cookie, 'careerpatra_session=')
  for (const cookie of [first.cookie, second.cookie]) {
    assert.equal((await call('session', undefined, cookie)).account, null)
    await call('resume', save, cookie, 401)
  }
  await call('login', credentials, '', 401)
  assert.deepEqual((await call('session', undefined, other.cookie)).account, other.account)
  const stats = await call('stats')
  assert.equal(stats.registeredUsers, 1)
  assert.equal(stats.resumesGenerated, 1)
  const fresh = await call('signup', credentials)
  assert.notEqual(fresh.account.id, accountId)
  assert.equal(fresh.resume, null)
  await call('account', payload, fresh.cookie, 403)
})

test('accounts sharing an IP can export concurrently with independent limits', async t => {
  let active = 0
  let peak = 0
  const bothStarted = Promise.withResolvers()
  const timer = setTimeout(bothStarted.resolve, 10000)
  t.after(() => clearTimeout(timer))
  const call = await fixture(t, async ({ draft }) => {
    peak = Math.max(peak, ++active)
    if (active === 2) bothStarted.resolve()
    await bothStarted.promise
    active--
    return Buffer.from('%PDF-' + draft.contact.name)
  })
  async function prepare(name) {
    const user = await call('signup', { ...credentials, email: name + '@example.com' })
    const accountId = user.account.id
    await call('resume', { accountId, version: 0, draft: emptyDraft(name), font: 'Inter' }, user.cookie)
    return (status = 200) => call('resume/pdf', { accountId, version: 1 }, user.cookie, status)
  }
  const a = await prepare('asha')
  const b = await prepare('dia')
  const results = await Promise.all(Array.from({ length: 6 }, () => Promise.all([a(), b()])))
  for (const pair of results) assert.deepEqual(pair, ['%PDF-asha', '%PDF-dia'])
  assert.equal(peak, 2)
  await a(429)
  assert.equal((await call('stats')).resumesGenerated, 12)
})

test('registration, session refresh, logout and login restore the saved résumé and font', async t => {
  const call = await fixture(t)
  const first = await call('signup', credentials)
  assert.equal(first.resume, null)
  assert.equal(first.version, 0)
  const draft = emptyDraft('Isha')
  draft.contact.title = 'Software Engineer'
  draft.contact.links[2].label = 'Behance'
  draft.contact.links[2].url = 'behance.net/isha'
  draft.contact.showSocialIcons = false
  const payload = { accountId: first.account.id, version: 0, draft, font: 'Lora' }
  const duplicate = structuredClone(payload)
  duplicate.draft.contact.links[2].url = 'www.linkedin.com/in/isha'
  await call('resume', duplicate, first.cookie, 400)
  assert.equal((await call('resume', payload, first.cookie)).version, 1)
  assert.deepEqual((await call('session', undefined, first.cookie)).resume.draft, draft)
  await call('logout', undefined, first.cookie)
  assert.equal((await call('session', undefined, first.cookie)).account, null)
  await call('resume', payload, first.cookie, 401)
  await call('login', { ...credentials, password: 'incorrect-password' }, '', 401)
  const again = await call('login', { ...credentials, email: 'Isha@example.com' })
  assert.equal(again.version, 1)
  assert.deepEqual(again.resume, { draft, font: 'Lora' })
  assert.notEqual(again.cookie, first.cookie)
})

test('account boundaries and optimistic versions prevent clobbering a saved draft', async t => {
  const call = await fixture(t)
  const a = await call('signup', credentials)
  const b = await call('signup', { ...credentials, email: 'dia@example.com' })
  const payload = { accountId: a.account.id, version: 0, draft: emptyDraft('Isha'), font: 'Classic' }
  await call('resume', payload, '', 401)
  await call('resume', payload, b.cookie, 403)
  await call('resume', { ...payload, draft: {} }, a.cookie, 400)
  await call('resume', payload, a.cookie)
  await call('resume', { ...payload, draft: emptyDraft() }, a.cookie, 409)
  assert.equal((await call('session', undefined, b.cookie)).resume, null)
  assert.equal((await call('session', undefined, a.cookie)).resume.draft.contact.name, 'Isha')
})

test('PDF export renders only the signed-in account’s matching saved version', async t => {
  const renders = []
  const call = await fixture(t, async resume => {
    renders.push(resume)
    return Buffer.from('%PDF-test')
  })
  const user = await call('signup', credentials)
  const request = { accountId: user.account.id, version: 0 }
  await call('resume/pdf', request, '', 401)
  await call('resume/pdf', request, user.cookie, 409)
  const saved = { draft: emptyDraft('Isha Patil'), font: 'Lora' }
  await call('resume', { ...request, ...saved }, user.cookie)
  await call('resume/pdf', request, user.cookie, 409)
  await call('resume/pdf', { accountId: 'another', version: 1 }, user.cookie, 403)
  assert.equal(renders.length, 0)
  assert.equal((await call('stats')).resumesGenerated, 0)
  const pdf = await call('resume/pdf', { ...request, version: 1, draft: emptyDraft('Ignored') },
    user.cookie, 200, 'Isha_Patil_Resume.pdf')
  assert.equal(pdf, '%PDF-test')
  assert.deepEqual(renders, [saved])
})

test('public totals count registered accounts and successful repeat PDF renders only', async t => {
  let fail = true
  const call = await fixture(t, async () => {
    if (fail) throw new Error('Renderer unavailable')
    return Buffer.from('%PDF-test')
  })
  assert.deepEqual(await call('stats'), { registeredUsers: 0, resumesGenerated: 0, cookie: undefined })
  const user = await call('signup', credentials)
  await call('signup', credentials, '', 409)
  const accountId = user.account.id
  await call('resume', { accountId, version: 0, draft: emptyDraft('Isha'), font: 'Inter' }, user.cookie)
  const payload = { accountId, version: 1 }
  await call('resume/pdf', payload, user.cookie, 503)
  assert.equal((await call('stats')).resumesGenerated, 0)
  fail = false
  await call('resume/pdf', payload, user.cookie)
  await call('resume/pdf', payload, user.cookie)
  await call('logout', undefined, user.cookie)
  assert.deepEqual(await call('stats'), { registeredUsers: 1, resumesGenerated: 2, cookie: undefined })
})
