import { readFileSync } from 'node:fs'
import { Pool } from 'pg'

export function postgresPool() {
  for (const key of ['PGHOST', 'PGPORT', 'PGDATABASE', 'PGUSER', 'PGPASSWORD']) {
    if (!process.env[key]) throw new Error('Missing ' + key)
  }
  const ca = readFileSync(process.env.PGSSLROOTCERT || new URL('../.data/prod-ca-2021.crt', import.meta.url))
  const pool = new Pool({
    ssl: { ca, rejectUnauthorized: true },
    max: 4, connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000,
  })
  pool.on('error', error => console.error('Idle PostgreSQL connection failed', error.code))
  return pool
}

export function postgresStore(db) {
  const one = async (sql, ...args) => (await db.query(sql, args)).rows[0]
  const run = async (sql, ...args) => (await db.query(sql, args)).rowCount
  return {
    stats: () => one(`
      SELECT (SELECT count(*)::int FROM careerpatra.users) AS "registeredUsers",
        pdf_exports::float8 AS "resumesGenerated" FROM careerpatra.statistics WHERE id = 1
    `),
    countExport: () => run('UPDATE careerpatra.statistics SET pdf_exports = pdf_exports + 1 WHERE id = 1'),
    insertUser: (id, email, hash) => run(`
      WITH created AS (
        INSERT INTO careerpatra.users (id, email, password_hash) VALUES ($1, $2, $3)
        ON CONFLICT (email) DO NOTHING RETURNING id
      )
      INSERT INTO careerpatra.resumes (user_id) SELECT id FROM created
    `, id, email, hash),
    findUser: email => one('SELECT id, password_hash FROM careerpatra.users WHERE email = $1', email),
    deleteUser: (id, hash, now) => run(`
      DELETE FROM careerpatra.users WHERE id = $1 AND EXISTS (
        SELECT 1 FROM careerpatra.sessions WHERE user_id = $1 AND token_hash = $2 AND expires > $3
      )
    `, id, hash, now),
    deleteSessions: (hash, now) => run('DELETE FROM careerpatra.sessions WHERE token_hash = $1 OR expires <= $2', hash, now),
    insertSession: (hash, id, expires) => run(
      'INSERT INTO careerpatra.sessions (token_hash, user_id, expires) VALUES ($1, $2, $3)', hash, id, expires),
    session: (hash, now) => one(`
      SELECT u.id, u.email, r.resume::text, r.version FROM careerpatra.sessions s
      JOIN careerpatra.users u ON u.id = s.user_id
      JOIN careerpatra.resumes r ON r.user_id = u.id
      WHERE s.token_hash = $1 AND s.expires > $2
    `, hash, now),
    save: (resume, id, version) => run(`
      UPDATE careerpatra.resumes SET resume = $1, version = version + 1
      WHERE user_id = $2 AND version = $3
    `, resume, id, version),
  }
}
