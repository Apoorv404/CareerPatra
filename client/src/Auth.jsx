import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, X } from 'lucide-react'
import { session } from './account'

export default function Auth({ mode, setMode, onLogin }) {
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [show, setShow] = useState(false)
  const signup = mode === 'signup'
  const reviewLogin = mode === 'review-login'
  useEffect(() => { dialog.current.showModal() }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      onLogin(await session(signup ? 'signup' : 'login', values))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="auth" aria-labelledby="auth-title"
    onCancel={e => busy ? e.preventDefault() : setMode(null)}>
    <button aria-label="Close" className="tool close" disabled={busy} onClick={() => setMode(null)}><X /></button>
    <span className="badge"><LockKeyhole /></span>
    <h2 id="auth-title">{signup ? 'Create your account' : reviewLogin ? 'Log in for AI review' : 'Welcome back'}</h2>
    <p>{signup ? 'Save your résumé to your account and edit it across devices.'
      : reviewLogin ? 'AI review uses the résumé saved to your account. Your guest draft stays on this device.'
        : 'Log in to open your last saved résumé.'}</p>
    <form onSubmit={submit}>
      <label>Email address
        <input name="email" type="email" autoComplete="email" required maxLength={254} autoFocus />
      </label>
      <label>Password
        <span className="password-field">
          <input name="password" type={show ? 'text' : 'password'} required minLength={12} maxLength={128}
            autoComplete={signup ? 'new-password' : 'current-password'} />
          <button type="button" className="tool" aria-label={show ? 'Hide password' : 'Show password'}
            onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</button>
        </span>
      </label>
      {signup && <small>Use at least 12 characters.</small>}
      {signup && <div className="signup-terms">
        By creating an account, you agree to the <a href="/terms.html" target="_blank" rel="noopener">Terms of Service</a> and
        acknowledge the <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.
      </div>}
      {error && <div className="danger" role="alert">{error}</div>}
      <button className="primary" disabled={busy}>
        {busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}<ArrowRight />
      </button>
    </form>
    <button className="link" disabled={busy} onClick={() => {
      setError('')
      setShow(false)
      setMode(signup ? 'login' : 'signup')
    }}>{signup ? 'Already registered? Log in' : 'New here? Create an account'}</button>
  </dialog>
}
