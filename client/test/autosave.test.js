import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyDraft } from '../../shared/draft.js'
import { autosave, session } from '../src/account.js'

test('login refuses incomplete saved résumé data instead of opening a blank editor', async t => {
  const account = { id: 'existing' }
  const resume = { draft: emptyDraft('Isha'), font: 'Inter' }
  const responses = [
    { account, version: 4, resume: null },
    { account, version: 0, resume },
    { account, version: -1, resume },
    { account, version: 4, resume },
  ]
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, options.method])
    return Response.json(responses.shift())
  })
  for (let i = 0; i < 3; i++) {
    await assert.rejects(session('login', {}), /Your account draft has not been changed/)
  }
  assert.deepEqual(await session('login', {}), { account, version: 4, resume })
  assert.deepEqual(calls, Array(4).fill(['/api/login', 'POST']))
})

test('no save on load, rapid changes coalesce, later edits wait for the new version', async () => {
  const calls = []
  let release
  const gate = new Promise(resolve => { release = resolve })
  const queue = autosave('account', 3, () => {}, async (path, method, body) => {
    calls.push(body)
    await gate
    return { version: body.version + 1 }
  })
  await queue.flush()
  assert.equal(calls.length, 0)
  queue.edit({ draft: 'first' })
  queue.edit({ draft: 'second' })
  const saving = queue.flush()
  queue.edit({ draft: 'third' })
  assert.equal(calls.length, 1)
  release()
  await saving
  assert.deepEqual(calls.map(c => [c.draft, c.version]), [['second', 3], ['third', 4]])
  assert.equal(queue.dirty(), false)
})

test('a failed request keeps the latest edit for manual retry', async () => {
  const statuses = []
  let attempts = 0
  const queue = autosave('account', 7, state => statuses.push(state), async (path, method, body) => {
    assert.equal(body.version, 7)
    if (!attempts++) throw Error('Offline')
    return { version: 8 }
  })
  queue.edit({ draft: 'changed' })
  await queue.flush()
  assert.equal(queue.dirty(), true)
  assert.equal(statuses.at(-1), 'failed')
  await queue.flush()
  assert.equal(statuses.at(-1), 'saved')
})
