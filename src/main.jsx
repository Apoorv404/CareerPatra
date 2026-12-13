import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CheckCheck, Printer, Layers } from 'lucide-react'
import { saveDraft } from './draft'
import { initialDraft } from './sample'
import Editor from './Editor'
import Preview from './Preview'
import '@fontsource-variable/inter'
import './style.css'

function App() {
  const [draft, change] = useState(() => initialDraft())
  const [saved, setSaved] = useState(null)
  useEffect(() => { setSaved(saveDraft(draft)) }, [draft])

  return <>
    <header>
      <nav>
        <div className="brand"><span><Layers /></span>CareerPatra</div>
        <span className="subtitle">Resume builder</span>
        <div role="status">{saved ? <><CheckCheck />Saved locally</> : saved === false && 'Unable to save locally'}</div>
        <button className="print" onClick={() => window.print()}><Printer />Print / Save as PDF</button>
      </nav>
    </header>
    <main>
      <Editor draft={draft} change={change} />
      <Preview draft={draft} />
    </main>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
