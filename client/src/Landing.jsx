import { ArrowRight, ArrowUpDown, Check, CloudCheck, Download, FileText, Layers, SlidersHorizontal } from 'lucide-react'

const benefits = [
  [SlidersHorizontal, 'Make it yours', 'Reorder sections, add your own and choose from five font styles.'],
  [CloudCheck, 'Pick up where you left off', 'Log in on another device to open your latest saved résumé.'],
  [Download, 'Export a clean PDF', 'Print or save an A4 résumé for free, with no watermark.'],
]

function SamplePage() {
  return <div className="showcase" aria-hidden="true">
    <div className="sample-paper">
      <div className="sample-name">Ira Kulkarni</div>
      <div className="sample-contact">Pune, India &nbsp; · &nbsp; ira@example.com &nbsp; · &nbsp; GitHub</div>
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

export default function Landing({ children, start, loggedIn, openAuth }) {
  return <div className="landing">
    <header>
      <nav>
        {children}
        {loggedIn ? <button className="primary" onClick={start}>My résumé</button> : <>
          <button className="login-button" onClick={() => openAuth('login')}>Log in</button>
          <button className="primary" onClick={() => openAuth('signup')}>Sign up</button>
        </>}
      </nav>
    </header>
    <main className="welcome">
      <div className="hero">
        <div className="intro">
          <div className="eyebrow"><Layers /> Free résumé builder</div>
          <h1>Your résumé,<br/><em>your way.</em></h1>
          <p>Put your strongest projects first. Build a résumé that shows what you can do, even before your first job.</p>
          <div className="hero-actions">
            <button className="primary" onClick={loggedIn ? start : () => openAuth('signup')}>
              {loggedIn ? 'Open my résumé' : 'Build my résumé'} <ArrowRight />
            </button>
            {!loggedIn && <button className="guest-action" onClick={start}>Continue as guest</button>}
          </div>
          {!loggedIn && <small>Guest drafts stay in this browser. Sign up to save across devices.</small>}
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
  </div>
}
