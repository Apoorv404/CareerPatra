import { useEffect, useRef, useState } from 'react'
import { LogOut, Trash2 } from 'lucide-react'

export default function AccountMenu({ email, disabled, onLogout, onDelete }) {
  const [open, setOpen] = useState(false)
  const container = useRef(null)
  const trigger = useRef(null)

  useEffect(() => {
    if (!open) return
    function dismiss(event) {
      if (!container.current?.contains(event.target)) setOpen(false)
    }
    function escape(event) {
      if (event.key !== 'Escape') return
      setOpen(false)
      trigger.current.focus()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return <div className="account-menu" ref={container}>
    <button ref={trigger} className="account-avatar" aria-label="Account menu"
      aria-expanded={open} aria-controls={open ? 'account-details' : undefined}
      onClick={() => setOpen(!open)}>
      {Array.from(email)[0].toUpperCase()}
    </button>
    {open && <div id="account-details" className="account-details">
      <div>
        <small>Signed in as</small>
        <strong>{email}</strong>
      </div>
      <button disabled={disabled} onClick={() => {
        setOpen(false)
        trigger.current.focus()
        onLogout()
      }}>
        <LogOut aria-hidden="true" /> Log out
      </button>
      <button className="delete-option" disabled={disabled} onClick={() => {
        setOpen(false)
        trigger.current.focus()
        onDelete()
      }}>
        <Trash2 aria-hidden="true" /> Delete account
      </button>
    </div>}
  </div>
}
