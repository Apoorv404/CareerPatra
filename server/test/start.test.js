import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const start = fileURLToPath(new URL('../src/start.js', import.meta.url))

for (const [backend, message] of [
  ['', /Missing PGHOST/],
  ['sqlite', /SQLite is for local testing only/],
  ['invalid', /Unknown CAREERPATRA_DB/],
]) {
  test('production fails closed with ' + (backend || 'missing PostgreSQL settings'), () => {
    const result = spawnSync(process.execPath, [start], {
      env: {
        ...process.env, NODE_ENV: 'production', PGHOST: '', CAREERPATRA_DB: backend,
        CAREERPATRA_DATA_DIR: ':memory:', PORT: '0',
      },
      timeout: 5000, encoding: 'utf8',
    })
    assert.equal(result.status, 1)
    assert.match(result.stderr, message)
  })
}
