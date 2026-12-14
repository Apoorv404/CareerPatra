import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { postgresPool } from './postgres.js'

const { PGHOST, PGUSER } = process.env
if (!PGUSER?.startsWith('postgres.') || !PGHOST?.endsWith('.pooler.supabase.com')) {
  throw new Error('Expected the Supabase session pooler and a postgres project user')
}
const pool = postgresPool()
const client = await pool.connect()
try {
  await client.query('BEGIN')
  await client.query(readFileSync(new URL('../migrations/002_runtime.sql', import.meta.url), 'utf8'))
  await client.query(readFileSync(new URL('../migrations/003_account_deletion.sql', import.meta.url), 'utf8'))
  const password = randomBytes(32).toString('hex')
  await client.query("SELECT set_config('careerpatra.credential', $1, true)", [password])
  await client.query(`DO $$ BEGIN
    EXECUTE format('ALTER ROLE careerpatra_app LOGIN PASSWORD %L', current_setting('careerpatra.credential'));
  END $$`)
  const user = PGUSER.replace(/^postgres\./, 'careerpatra_app.')
  writeFileSync(new URL('../.env.hosted', import.meta.url),
    `PGHOST=${PGHOST}\nPGUSER=${user}\nPGPASSWORD=${password}\nPGPORT=5432\nPGDATABASE=postgres\n`,
    { flag: 'wx', mode: 0o600 })
  await client.query('COMMIT')
  console.log('Created the server role. Hosting credentials saved in server/.env.hosted.')
} catch (error) {
  await client.query('ROLLBACK')
  console.error('Server role setup failed:', error.code)
  process.exitCode = 1
} finally {
  client.release()
  await pool.end()
}
