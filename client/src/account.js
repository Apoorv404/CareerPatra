import { validDraft } from '../../shared/draft.js'
import { fonts } from '../../shared/fonts.js'

// A sleeping backend may take a minute to answer the first session check.
export async function request(path, method = 'GET', body, signal = AbortSignal.timeout(path === 'session' ? 90000 : 15000)) {
  let response
  let data
  try {
    response = await fetch('/api/' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-InkMyCV': '1' },
      body: JSON.stringify(body),
      signal,
    })
    if (response.ok && response.headers.get('Content-Type')?.startsWith('application/pdf')) {
      return await response.blob()
    }
    data = await response.json()
  } catch {
    throw new Error('Could not reach the account service. Check your connection and retry.')
  }
  if (!response.ok) throw Object.assign(new Error(data.error || 'Request failed.'), { status: response.status })
  return data
}

export async function session(action = 'session', credentials) {
  const data = await request(action, credentials ? 'POST' : 'GET', credentials)
  if (data?.account === null && !credentials) return data
  const { account, version, resume } = data
  const validResume = version === 0 ? resume === null :
    validDraft(resume?.draft) && Array.isArray(resume.draft.contact.links) && Object.hasOwn(fonts, resume.font)
  if (!account?.id || !Number.isSafeInteger(version) || version < 0 || !validResume) {
    throw new Error('Could not load the saved résumé. Your account draft has not been changed.')
  }
  return data
}

// Only edits enter the queue. Loading an account never triggers a write.
// A second edit during a request waits for the first response's new version.
export function autosave(accountId, version, notify, send = request) {
  let pending = null
  let inFlight = false
  let timer

  async function flush() {
    clearTimeout(timer)
    if (inFlight || !pending) return
    const edit = pending
    pending = null
    inFlight = true
    notify('saving')
    try {
      const result = await send('resume', 'PUT', { ...edit, accountId, version })
      version = result.version
    } catch (error) {
      clearTimeout(timer)
      pending ??= edit
      inFlight = false
      notify('failed', error)
      return
    }
    inFlight = false
    if (pending) return flush()
    notify('saved')
  }

  return {
    edit(value) {
      pending = value
      notify('saving')
      clearTimeout(timer)
      timer = setTimeout(flush, 400)
    },
    flush,
    savedVersion: () => version,
    dirty: () => Boolean(inFlight || pending),
  }
}
