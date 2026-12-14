import { useEffect, useState } from 'react'
import { request } from './account'
import { ArrowRight, ArrowUpDown, Check, CloudCheck, Download, FileText, FilePenLine, Github, SlidersHorizontal } from 'lucide-react'
import AccountMenu from './AccountMenu'
import { SupportButton } from './Upcoming'

const benefits = [
  [SlidersHorizontal, 'Make it yours', 'Reorder sections, add your own and choose from five font styles.'],
  [CloudCheck, 'Pick up where you left off', 'Log in on another device to open your latest saved résumé.'],
  [Download, 'Export a clean PDF', 'Print or save an A4 résumé for free, with no watermark.'],
]

function LandingStats() {
  const [stats, setStats] = useState(null)
  useEffect(() => {
    async function refresh() {
      if (document.hidden) return
      try {
        setStats(await request('stats'))
      } catch {
        // Keep the last known totals and retry on the next refresh.
      }
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    const timer = setInterval(refresh, 60000)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(timer)
    }
  }, [])

  if (!stats) return null
  return <div className="stats-window">
    {[0, 1].map(copy => <dl key={copy} aria-hidden={copy === 1}>
      <div><dt>Registered users</dt><dd>{stats.registeredUsers.toLocaleString()}</dd></div>
      <div><dt>Résumés generated</dt><dd>{stats.resumesGenerated.toLocaleString()}</dd></div>
    </dl>)}
  </div>
}

function SamplePage() {
  return <div className="showcase" aria-hidden="true">
    <div className="sample-paper">
      <div className="sample-name">Atharva Patil</div>
      <div className="sample-contact">Pune, India &nbsp; · &nbsp; atharva@example.com &nbsp; · &nbsp; GitHub</div>
      <h3>Education</h3>
      <strong>Deccan College of Technology</strong>
      <p>B.Tech in Computer Science &nbsp; · &nbsp; CGPA 8.7</p>
      <h3>Projects</h3>
      <strong>Campus Connect</strong><p>React, JavaScript, PostgreSQL</p>
      <ul><li>Built a shared calendar for 12 student clubs.</li><li>Added reminders for workshops and events.</li></ul>
      <h3>Experience</h3>
      <strong>Software Engineering Intern</strong>
      <p>Nilaya Labs &nbsp; · &nbsp; May – July 2025</p>
      <ul><li>Created a dashboard to track weekly signups.</li></ul>
      <h3>Skills</h3>
      <p>Python, JavaScript, React, SQL, Git</p>
    </div>
    <div className="float-tag sort-tag"><ArrowUpDown />Projects</div>
    <div className="float-tag pdf-tag"><FileText />Résumé.pdf <Check /></div>
  </div>
}

export default function Landing({ children, start, account, leaving, onLogout, onDelete, openAuth }) {
  const loggedIn = Boolean(account)
  return <div className="landing" inert={leaving}>
    <header>
      <nav>
        {children}
        {loggedIn ? <button className="primary" onClick={start}>My résumé</button> : <>
          <button className="login-button" onClick={() => openAuth('login')}>Log in</button>
          <button className="primary" onClick={() => openAuth('signup')}>Sign up</button>
        </>}
        {account && <AccountMenu email={account.email} disabled={leaving} onLogout={onLogout} onDelete={onDelete} />}
      </nav>
    </header>
    <main className="welcome">
      <div className="hero">
        <div className="intro">
          <div className="eyebrow"><FilePenLine /> Free résumé builder</div>
          <h1>Your résumé,<br/><em>your way.</em></h1>
          <p>Put your strongest projects first. Build a résumé that shows what you can do, even before your first job.</p>
          <div className="hero-actions">
            <button className="primary" onClick={loggedIn ? start : () => openAuth('signup')}>
              {loggedIn ? 'Open my résumé' : 'Build my résumé'} <ArrowRight />
            </button>
            {!loggedIn && <button className="guest-action" onClick={start}>Continue as guest</button>}
          </div>
          {!loggedIn && <small>Guest drafts stay in this browser. Sign up to save across devices.</small>}
          <LandingStats />
        </div>
        <SamplePage />
      </div>
      <div className="benefits">
        {benefits.map(([Icon, title, text]) => <div key={title}>
          <span className="badge"><Icon /></span>
          <div><h2>{title}</h2><p>{text}</p></div>
        </div>)}
      </div>
    </main>
    <footer className="landing-footer">
      <div className="footer-credit">
        <img src="/careerpatra.svg" width="28" height="28" alt="" />
        <span className="footer-copyright">
          <span>© {new Date().getFullYear()} CareerPatra.</span>
          <span>All rights reserved.</span>
        </span>
      </div>
      <div className="footer-policies">
        <a href="/privacy.html">Privacy Policy</a>
        <a href="/terms.html">Terms of Service</a>
      </div>
      <div className="footer-support">
        <span>Made by <a className="footer-author" href="https://github.com/Apoorv404"
          target="_blank" rel="noopener noreferrer" aria-label="Apoorv on GitHub">
          Apoorv <Github aria-hidden="true" />
        </a></span>
        <SupportButton />
      </div>
    </footer>
  </div>
}
