import { readFileSync } from 'node:fs'
import { postgresPool } from './postgres.js'

const pool = postgresPool()
const client = await pool.connect()
try {
  await client.query('BEGIN')
  await client.query(readFileSync(new URL('../migrations/001_accounts.sql', import.meta.url), 'utf8'))
  await client.query('COMMIT')
  console.log('Created the empty database schema for InkMyCV.')
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally {
  client.release()
  await pool.end()
}
