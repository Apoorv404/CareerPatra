import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export function openDatabase(directory = process.env.INKMYCV_DATA_DIR ?? process.env.CAREERPATRA_DATA_DIR) {
  directory ||= resolve(import.meta.dirname, '../.data')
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
    -- Existing databases lack ON DELETE CASCADE. Keep cleanup in the same statement.
    CREATE TRIGGER IF NOT EXISTS remove_user_sessions BEFORE DELETE ON users
    BEGIN
      DELETE FROM sessions WHERE user_id = OLD.id;
    END;
    CREATE TABLE IF NOT EXISTS statistics (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      pdf_exports INTEGER NOT NULL DEFAULT 0
    );
    INSERT OR IGNORE INTO statistics (id) VALUES (1);
  `)
  return {
    close: () => db.close(),
    stats: () => db.prepare(`
      SELECT (SELECT COUNT(*) FROM users) AS registeredUsers, pdf_exports AS resumesGenerated
      FROM statistics WHERE id = 1
    `).get(),
    countExport: () => db.prepare('UPDATE statistics SET pdf_exports = pdf_exports + 1 WHERE id = 1').run(),
    insertUser: (id, email, hash) => db.prepare('INSERT OR IGNORE INTO users (id, email, password_hash) VALUES (?, ?, ?)')
      .run(id, email, hash).changes,
    findUser: email => db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email),
    deleteUser: (id, hash, now) => db.prepare(`
      DELETE FROM users WHERE id = ? AND EXISTS (
        SELECT 1 FROM sessions WHERE user_id = users.id AND token_hash = ? AND expires > ?
      )
    `).run(id, hash, now).changes,
    deleteSessions: (hash, now) => db.prepare('DELETE FROM sessions WHERE token_hash = ? OR expires <= ?').run(hash, now),
    insertSession: (hash, id, expires) => db.prepare('INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)')
      .run(hash, id, expires),
    session: (hash, now) => db.prepare(`
      SELECT id, email, resume, version FROM users JOIN sessions ON users.id = sessions.user_id
      WHERE token_hash = ? AND expires > ?
    `).get(hash, now),
    save: (resume, id, version) => db.prepare('UPDATE users SET resume = ?, version = version + 1 WHERE id = ? AND version = ?')
      .run(resume, id, version).changes,
  }
}
