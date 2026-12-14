import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export function openDatabase(directory = process.env.CAREERPATRA_DATA_DIR || resolve(import.meta.dirname, '../.data')) {
  if (directory !== ':memory:') mkdirSync(directory, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(directory === ':memory:' ? directory : join(directory, 'accounts.sqlite'))
  db.exec(`
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      resume TEXT,
      version INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS statistics (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      pdf_exports INTEGER NOT NULL DEFAULT 0
    );
    INSERT OR IGNORE INTO statistics (id) VALUES (1);
  `)
  return db
}

export function readStats(db) {
  return db.prepare(`
    SELECT (SELECT COUNT(*) FROM users) AS registeredUsers, pdf_exports AS resumesGenerated
    FROM statistics WHERE id = 1
  `).get()
}

export function countExport(db) {
  db.prepare('UPDATE statistics SET pdf_exports = pdf_exports + 1 WHERE id = 1').run()
}

const derive = promisify(scrypt)
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

export async function register(db, email, password) {
  const salt = randomBytes(16).toString('hex')
  const digest = await derive(password, salt, 64, options)
  const id = randomUUID()
  const result = db.prepare('INSERT OR IGNORE INTO users (id, email, password_hash) VALUES (?, ?, ?)')
    .run(id, email, salt + ':' + digest.toString('hex'))
  return result.changes ? id : null
}

export async function authenticate(db, email, password) {
  const user = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email)
  // Do the same password work even when the address is unknown.
  const [salt, hash] = user ? user.password_hash.split(':') : ['missing', '00'.repeat(64)]
  const digest = await derive(password, salt, 64, options)
  return timingSafeEqual(digest, Buffer.from(hash, 'hex')) ? user?.id : null
}

export const sessionSeconds = 7 * 24 * 3600

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

export function endSession(db, token) {
  db.prepare('DELETE FROM sessions WHERE token_hash = ? OR expires <= ?').run(hashToken(token), Date.now())
}

export function startSession(db, userId, previous) {
  endSession(db, previous)
  const token = randomBytes(32).toString('hex')
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)')
    .run(hashToken(token), userId, Date.now() + sessionSeconds * 1000)
  return token
}

export function readSession(db, token) {
  const user = db.prepare(`
    SELECT id, email, resume, version FROM users JOIN sessions ON users.id = sessions.user_id
    WHERE token_hash = ? AND expires > ?
  `).get(hashToken(token), Date.now())
  if (!user) return { account: null }
  return {
    account: { id: user.id, email: user.email },
    resume: JSON.parse(user.resume),
    version: user.version,
  }
}
