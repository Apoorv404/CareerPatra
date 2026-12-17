import { useEffect, useRef, useState } from 'react'
import { Check, CircleCheck, CircleHelp, Pencil, Scissors, Sparkles, X } from 'lucide-react'
import { applySuggestion, reviewCategories, reviewSections, reviewSizeLimit } from '../../shared/review.js'
import { request } from './account'
import './review.css'

const categoryIcons = { keep: CircleCheck, rewrite: Pencil, missing_context: CircleHelp, shorten: Scissors }

function reviewComment({ category, feedback }, original) {
  // The original is already directly above the note. Keep partial quotes intact.
  if (category === 'keep') {
    const match = feedback.match(/^[“"](.+?)[”"] ((?:shows|conveys|provides|indicates|details|states|explains|clearly)\b.+)$/i)
    if (match && match[1].replace(/\.$/, '') === original.trim().replace(/\.$/, '')) {
      return match[2][0].toUpperCase() + match[2].slice(1)
    }
  }
  return feedback
}

export default function ReviewDialog({ draft, edit, accountId, version, saveStatus, close }) {
  const dialog = useRef(null)
  const controller = useRef(null)
  const [sections] = useState(() => reviewSections(draft))
  const tooLong = JSON.stringify(sections).length > reviewSizeLimit
  const [pending, setPending] = useState(false)
  const [results, setResults] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    dialog.current.showModal()
    return () => controller.current?.abort()
  }, [])

  async function submit() {
    if (pending || !sections.length || tooLong) return
    setError('')
    setPending(true)
    controller.current = new AbortController()
    const { signal } = controller.current
    try {
      const result = await request('review', 'POST', { accountId, version, scope: 'resume' },
        AbortSignal.any([signal, AbortSignal.timeout(40000)]))
      if (!signal.aborted) setResults(result)
    } catch (err) {
      if (!signal.aborted) setError(err.status ? err.message : 'Could not reach AI review. Please retry.')
    } finally {
      if (!signal.aborted) {
        setPending(false)
        dialog.current.scrollTop = 0
      }
    }
  }

  function decide(item, original, accept) {
    if (accept) {
      const next = applySuggestion(draft, original, item.replacement)
      if (next === draft) {
        setError('This bullet changed. Close the review and try again.')
        return
      }
      edit(next)
    }
    setResults({ ...results, suggestions: results.suggestions.map(result => result.id === item.id
      ? { ...result, decision: accept ? 'Accepted' : 'Dismissed' } : result) })
  }

  return <dialog ref={dialog} className="auth review-dialog" aria-labelledby="review-title" onCancel={close}>
    <button aria-label="Close review" className="tool close" onClick={close}><X /></button>
    <h2 id="review-title"><Sparkles aria-hidden="true" /> Résumé review</h2>
    {error && <p className="review-error" role="alert">{error}</p>}
    {pending ? <>
      <p role="status">Reviewing your résumé…</p>
      <button className="link" onClick={close}>Stop waiting</button>
    </> : results ? <>
      <div className="review-overview" aria-live="polite">
        {results.overview && <><h3>Overall assessment</h3><p>{results.overview}</p></>}
        {results.applicationFocus && <ApplicationFocus {...results.applicationFocus} />}
        {results.partial && <p role="status">Some feedback could not be verified and was left out.</p>}
        {results.languageWarning && <p role="alert">We hid feedback that appeared to be in another language.</p>}
        {results.priorities.length > 0 && <>
          <h3>What to improve first</h3>
          <ol>{results.priorities.map((text, i) => <li key={i}>{text}</li>)}</ol>
        </>}
      </div>
      {results.suggestions.length > 0 && <>
        <h3>Bullet feedback</h3>
        <p>{results.suggestions.filter(item => item.category === 'keep' && !item.localTip).length} of {results.suggestions.length} ready as written.
          {results.suggestions.some(item => item.replacement) && ' Check each edit before accepting. Accepted edits autosave.'}</p>
      </>}
      {results.suggestions.map(item => {
        const section = sections.find(s => s.entries.some(e => e.bullets.some(b => b.id === item.id)))
        const entry = section.entries.find(e => e.bullets.some(b => b.id === item.id))
        const original = entry.bullets.find(b => b.id === item.id)
        const unverified = item.localTip && item.category === 'keep'
        const Icon = unverified ? CircleHelp : categoryIcons[item.category]
        return <div key={item.id} className="review-item">
          <h4>
            <span className={`review-category ${unverified ? 'unverified' : item.category}`}>
              <Icon aria-hidden="true" />{unverified ? 'No verified edit' : reviewCategories[item.category]}
            </span>
            {[section.name, entry.title].filter(Boolean).join(' · ')}
          </h4>
          <div className="review-pair">
            <div><b>Original</b>{original.text}</div>
            {item.replacement && <div className="proposed"><b>Suggested</b>{item.replacement}</div>}
          </div>
          <p>{item.localTip && <b>InkMyCV tip · </b>}{reviewComment(item, original.text)}</p>
          {item.decision ? <strong role="status">{item.decision}</strong> : item.category !== 'keep' && <div className="review-actions">
            <button onClick={() => decide(item, original, false)}>Dismiss</button>
            {item.replacement && <button className="primary" disabled={saveStatus === 'failed'}
              onClick={() => decide(item, original, true)}><Check />Accept edit</button>}
          </div>}
        </div>
      })}
      {saveStatus === 'failed' && <p role="alert" className="review-error">Save failed. Close this review to retry saving.</p>}
      <button className="link" onClick={close}>Done</button>
    </> : <>
      <p>Groq will review all visible sections together and give feedback in English. When there’s enough evidence, it will suggest a field and example job titles to search for.
        We exclude the contact header, hidden sections, links and fields with detected contact details.
        Check for personal information before sending.
        {' '}<a href="/privacy.html" target="_blank" rel="noopener">Privacy policy</a></p>
      {tooLong ? <p role="alert">This résumé is too long for one review. Hide a section or shorten the text and try again.</p>
        : sections.length ? <>
        <details className="review-preview">
          <summary>Preview what will be sent</summary>
          <div>
            {sections.map(({ name, entries }, i) => <div key={i}>
              <h4>{name}</h4>
              {entries.map(({ bullets, ...fields }, j) => <div key={j}>
                {Object.values(fields).join(' · ')}
                {!!bullets.length && <ul>{bullets.map(b => <li key={b.id}>{b.text}</li>)}</ul>}
              </div>)}
            </div>)}
          </div>
        </details>
        <div className="review-actions">
          <span>{sections.length} {sections.length === 1 ? 'section' : 'sections'} included</span>
          <button className="primary" onClick={submit}>Send to Groq</button>
        </div>
      </> : <p>Add content to a visible section to get started.</p>}
    </>}
  </dialog>
}

export function ApplicationFocus({ domain, jobTitles, evidence }) {
  if (!jobTitles?.length) return null
  return <section className="review-focus">
    <h3>Where to focus your job search</h3>
    <p>Consider roles in <strong>{domain}</strong>.</p>
    <h4>Example job titles to search for</h4>
    <ul className="review-jobs">{jobTitles.map(title => <li key={title}>{title}</li>)}</ul>
    <h4>Supporting details from your résumé</h4>
    <ul>{evidence.map(quote => <li key={quote}>{quote}</li>)}</ul>
  </section>
}
