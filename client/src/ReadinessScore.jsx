import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ChevronDown, ChevronRight, CircleCheck, X } from 'lucide-react'
import { atsReadiness } from './readiness'
import './readiness.css'

function Breakdown({ report, close, onJump }) {
  const dialog = useRef(null)
  const first = report.categories.find(group => group.score < group.max)
  useEffect(() => {
    dialog.current.showModal()
  }, [])

  return <dialog className="auth readiness-dialog" ref={dialog} aria-labelledby="readiness-title" onClose={close}>
    <div className="row">
      <h2 id="readiness-title">ATS Readiness Score</h2>
      <button className="tool" aria-label="Close" onClick={() => dialog.current.close()}><X /></button>
    </div>
    <div className="readiness-total">
      <strong>{report.score}<span> / 100</span></strong>
      <div className="readiness-track"><div style={{ width: report.score + '%' }} /></div>
    </div>
    <p>These local checks use your visible résumé and English wording patterns.
      They can miss issues or flag valid text. They don’t verify claims, open links or predict an employer’s decision.</p>
    {!first && <div className="readiness-success"><CircleCheck />All checks passed</div>}
    {report.categories.map(group =>
      <details key={group.name} open={group === first}>
        <summary>
          {group.name}
          <span>{group.score} / {group.max}</span>
          <ChevronDown aria-hidden="true" />
        </summary>
        {group.checks.map(rule => <div className="readiness-check" key={rule.label}>
          <div className="row">
            {rule.score === rule.max && <CircleCheck aria-hidden="true" />}
            {rule.label}<span>{rule.score} / {rule.max}</span>
          </div>
          {rule.score < rule.max && <>
            <div>{rule.tip}</div>
            <div className="readiness-links">
              {rule.targets.map(target =>
                <button key={target.id} aria-label={`Go to ${target.label} for ${rule.label}`} onClick={() => {
                  dialog.current.close()
                  onJump(target)
                }}>{target.label}<ArrowRight aria-hidden="true" /></button>
              )}
            </div>
          </>}
        </div>)}
      </details>
    )}
  </dialog>
}

export default function ReadinessScore({ draft, onJump }) {
  const report = useMemo(() => atsReadiness(draft), [draft])
  const [open, setOpen] = useState(false)
  return <>
    <button className="readiness-button" aria-haspopup="dialog" onClick={() => setOpen(true)}
      aria-label={`ATS Readiness Score ${report.score} out of 100. View suggestions`}>
      <span className="readiness-ring" style={{ '--progress': report.score + '%' }} />
      <span>ATS<span> Readiness</span></span>
      <strong aria-live="polite" aria-atomic="true">{report.score}/100</strong>
      <ChevronRight aria-hidden="true" />
    </button>
    {open && <Breakdown report={report} close={() => setOpen(false)} onJump={onJump} />}
  </>
}
