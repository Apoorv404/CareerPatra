import { useEffect, useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { request } from './account'

export default function DeleteAccount({ account, onCancel, onDeleted }) {
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const password = new FormData(event.currentTarget).get('password')
    setBusy(true)
    setError('')
    try {
      await request('account', 'DELETE', { accountId: account.id, password })
      onDeleted()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="auth delete-account" aria-labelledby="delete-title"
    aria-describedby="delete-warning" onCancel={event => busy ? event.preventDefault() : onCancel()}>
    <span className="badge"><Trash2 aria-hidden="true" /></span>
    <h2 id="delete-title">Delete account?</h2>
    <p id="delete-warning">This permanently deletes the account for <strong>{account.email}</strong> and
      its saved résumé. You’ll lose unsaved changes and be signed out on every device.
      Guest drafts and downloaded files stay on your devices. You can’t undo this.</p>
    <form onSubmit={submit}>
      <label>Current password
        <input name="password" type="password" required maxLength={128} autoComplete="current-password"
          disabled={busy} />
      </label>
      {error && <div className="danger" role="alert">{error}</div>}
      <div className="delete-actions">
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button className="primary" disabled={busy}>{busy ? 'Deleting…' : 'Delete account'}</button>
      </div>
    </form>
  </dialog>
}
