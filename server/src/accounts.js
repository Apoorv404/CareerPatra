import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

export async function register(db, email, password) {
  const salt = randomBytes(16).toString('hex')
  const digest = await derive(password, salt, 64, options)
  const id = randomUUID()
  const created = await db.insertUser(id, email, salt + ':' + digest.toString('hex'))
  return created ? id : null
}

export async function authenticate(db, email, password) {
  const user = await db.findUser(email)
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
  return db.deleteSessions(hashToken(token), Date.now())
}

export async function deleteAccount(db, account, password, token) {
  const id = await authenticate(db, account.email, password)
  if (id !== account.id) return false
  // Recheck the session at deletion time in case it ended during password verification.
  return Boolean(await db.deleteUser(id, hashToken(token), Date.now()))
}

export async function startSession(db, userId, previous) {
  await endSession(db, previous)
  const token = randomBytes(32).toString('hex')
  await db.insertSession(hashToken(token), userId, Date.now() + sessionSeconds * 1000)
  return token
}

export async function readSession(db, token) {
  if (!token) return { account: null }
  const user = await db.session(hashToken(token), Date.now())
  if (!user) return { account: null }
  return {
    account: { id: user.id, email: user.email },
    resume: JSON.parse(user.resume),
    version: user.version,
  }
}
