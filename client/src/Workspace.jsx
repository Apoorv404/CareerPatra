import { useEffect, useState } from 'react'
import { CheckCheck, CloudCheck, LogOut, Printer } from 'lucide-react'
import { emptyDraft } from '../../shared/draft.js'
import { saveDraft } from './draft'
import { savedGuestDraft } from './sample'
import { autosave, request } from './account'
import Editor from './Editor'
import Preview from './Preview'

async function printResume() {
  await document.fonts.ready
  window.print()
}

export default function Workspace({ user, appearance, updateAppearance, children, openAuth, onExit }) {
  const { account, resume, version } = user
  const [guest] = useState(() => resume ? null : savedGuestDraft())
  const [draft, setDraft] = useState(() => (account ? resume?.draft : guest) ?? emptyDraft())
  const [font, setFont] = useState(() => account ? resume?.font ?? 'Classic' : appearance.font)
  const [offerImport, setOfferImport] = useState(Boolean(account && guest))
  const [status, setStatus] = useState(resume ? 'saved' : 'ready')
  const [error, setError] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [queue] = useState(() => account && autosave(account.id, version, (state, failure) => {
    setStatus(state)
    setError(failure)
  }))

  useEffect(() => {
    if (!queue) return
    function guard(event) {
      if (!queue.dirty()) return
      queue.flush()
      event.preventDefault()
      event.returnValue = true
    }
    function flushHidden() {
      if (document.hidden && queue.dirty()) queue.flush()
    }
    window.addEventListener('beforeunload', guard)
    document.addEventListener('visibilitychange', flushHidden)
    return () => {
      window.removeEventListener('beforeunload', guard)
      document.removeEventListener('visibilitychange', flushHidden)
    }
  }, [queue])

  function edit(next, nextFont = font) {
    setDraft(next)
    setFont(nextFont)
    setOfferImport(false)
    if (queue) {
      queue.edit({ draft: next, font: nextFont })
    } else {
      if (font !== nextFont) updateAppearance({ font: nextFont })
      setStatus(saveDraft(next) ? 'saved' : 'failed')
    }
  }

  async function leave(logout) {
    if (status === 'saving') return
    if (status === 'failed' && !window.confirm('Leave and discard unsaved edits?')) return
    setLeaving(true)
    try {
      if (logout) await request('logout', 'POST')
      onExit(logout)
    } catch (err) {
      setError(err)
      setLeaving(false)
    }
  }

  const messages = {
    ready: account ? 'Account autosave on' : 'Guest mode',
    saving: 'Saving…',
    saved: account ? 'Saved to account' : 'Saved locally',
    failed: 'Not saved',
  }
  const blocked = leaving || status === 'saving'
  return <>
    <header>
      <nav className="builder-nav">
        {children}
        <div role="status" className={status === 'failed' ? 'danger' : ''}>
          {status === 'saved' && (account ? <CloudCheck /> : <CheckCheck />)}
          {messages[status]}
        </div>
        <button className="print" onClick={printResume}><Printer />Print / Save as PDF</button>
      </nav>
    </header>
    <div className="account-strip">
      <button onClick={() => leave(false)} disabled={blocked}>Home</button>
      {account ? <>
        <span>{account.email}</span>
        <button onClick={() => leave(true)} disabled={blocked}><LogOut />Log out</button>
      </> : <>
        <span>Saved on this browser only</span>
        <button onClick={() => openAuth('login')}>Log in</button>
      </>}
    </div>
    {offerImport && <div className="notice">
      <span>There’s a guest résumé on this browser. Copy it to your empty account?</span>
      <button onClick={() => edit(guest, appearance.font)}>Copy guest résumé</button>
      <button onClick={() => setOfferImport(false)}>Start blank</button>
    </div>}
    {(error || status === 'failed') && <div role="alert" className="notice">
      <span>{error?.message || 'Browser storage is unavailable.'}</span>
      {status === 'failed' && <button onClick={() => queue ? queue.flush() : edit(draft)}>Retry save</button>}
    </div>}
    <main inert={leaving}>
      <Editor draft={draft} change={edit} />
      <Preview draft={draft} font={font} onFontChange={next => edit(draft, next)} />
    </main>
  </>
}
