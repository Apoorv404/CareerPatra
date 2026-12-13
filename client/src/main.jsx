import { useEffect, useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Layers, Sun, Moon } from 'lucide-react'
import { session } from './account'
import { loadAppearance, saveAppearance } from './appearance'
import Workspace from './Workspace'
import Landing from './Landing'
import Auth from './Auth'
import '@fontsource-variable/inter'
import '@fontsource-variable/lora'
import '@fontsource-variable/roboto-slab'
import '@fontsource-variable/source-sans-3'
import './style.css'
import './landing.css'

function App() {
  const [appearance, setAppearance] = useState(() => loadAppearance())
  const [appearanceSaved, setAppearanceSaved] = useState(true)
  const [user, setUser] = useState(null)
  const [editing, setEditing] = useState(false)
  const [authMode, setAuthMode] = useState(null)
  const [loadError, setLoadError] = useState('')
  const dark = appearance.theme === 'dark'

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = appearance.theme
  }, [appearance.theme])

  function updateAppearance(changes) {
    const next = { ...appearance, ...changes }
    setAppearance(next)
    setAppearanceSaved(saveAppearance(next))
  }

  function show(next, editor) {
    setUser(next)
    setEditing(editor)
    setAuthMode(null)
    setLoadError('')
    window.history.replaceState(null, '', location.pathname + (editor ? '#builder' : ''))
    window.scrollTo(0, 0)
  }

  async function restore() {
    setUser(null)
    setLoadError('')
    try {
      const current = await session()
      show(current, Boolean(current.account) || location.hash === '#builder')
    } catch (error) {
      setLoadError(error.message)
    }
  }
  useEffect(() => { restore() }, [])

  const brand = <div className="brand"><span><Layers /></span>CareerPatra</div>
  const theme = <button className="theme-toggle" aria-label="Dark mode" aria-pressed={dark}
    title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
    onClick={() => updateAppearance({ theme: dark ? 'light' : 'dark' })}>
    {dark ? <Sun /> : <Moon />}
  </button>

  if (!user) return <div className="loading">
    {brand}
    {loadError ? <>
      <p role="alert">{loadError}</p>
      <button className="primary" onClick={restore}>Retry</button>
      <button className="link" onClick={() => show({ account: null }, true)}>Continue as guest</button>
    </> : <p>Opening CareerPatra…</p>}
  </div>

  return <>
    {!appearanceSaved && <div role="alert" className="notice">Appearance settings could not be saved.</div>}
    {editing ? <Workspace key={user.account?.id || 'guest'} user={user} appearance={appearance}
      updateAppearance={updateAppearance} openAuth={setAuthMode}
      onExit={logout => show({ account: logout ? null : user.account }, false)}>
      {brand}{theme}
    </Workspace> : <Landing loggedIn={Boolean(user.account)} openAuth={setAuthMode}
      start={() => user.account ? restore() : show({ account: null }, true)}>
      {brand}{theme}
    </Landing>}
    {authMode && <Auth mode={authMode} setMode={setAuthMode} onLogin={next => show(next, true)} />}
  </>
}

createRoot(document.getElementById('root')).render(<App />)
