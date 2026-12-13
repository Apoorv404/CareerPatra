import { useState } from 'react'
import { ChevronDown, Minus, Plus, Type } from 'lucide-react'
import { fonts } from '../../shared/fonts.js'
import { visibleSections, webLink } from './draft'
import { ProfileLinks } from './SocialLinks'
import { educationDates, formatScore } from './education'

function ContactHeader({ contact }) {
  const { name, location, email, phone, links } = contact
  return <div className="identity">
    {name.trim() ? <h1>{name}</h1> : <h1 className="name-hint">Your Name</h1>}
    <div className="contact-line">
      {location.trim() && <span>{location}</span>}
      {email.trim() && <a href={'mailto:' + email.trim()}>{email}</a>}
      {phone.trim() && <a href={'tel:' + phone.replace(/[^+\d]/g, '')}>{phone}</a>}
    </div>
    <ProfileLinks links={links} />
  </div>
}

function EducationHeading({ item }) {
  const { startDate, graduationDate } = educationDates(item)
  const dates = item.dates || [startDate, graduationDate].filter(Boolean).join(' – ')
  const program = [item.detail, item.fieldOfStudy].filter(Boolean).join(' · ')
  const score = formatScore(item)
  return <div className="education-heading">
    <div>
      <b>{item.title}</b>
      {item.location && <span>{item.title && ' · '}{item.location}</span>}
      {program && <div><em>{program}</em></div>}
    </div>
    <div>
      {dates && <time>{dates}</time>}
      {score && <div>{score}</div>}
    </div>
  </div>
}

function EntryHeading({ item, kind }) {
  if (kind === 'education') return <EducationHeading item={item} />
  const href = webLink(item.url)
  if (kind === 'skills') {
    return <><b>{item.title}{item.title && item.detail && ': '}</b>{item.detail}</>
  }
  if (kind === 'certifications' || kind === 'awards') {
    const fallback = kind === 'certifications' ? 'View credential' : 'View award'
    const title = item.title.trim() || (href ? fallback : '')
    const issuer = item.detail.trim()
    return <div className="row">
      <span>• {href ? <a href={href} target="_blank" rel="noreferrer">{title}</a> : title}
        {title && issuer && ' – '}{issuer}
      </span>
      {item.dates && <time>{item.dates}</time>}
    </div>
  }
  return <>
    <div className="row">
      <b>{href ? <a href={href} target="_blank" rel="noreferrer">{item.title || 'View project'}</a> : item.title}</b>
      <time>{item.dates}</time>
    </div>
    {item.detail && <em>{item.detail}</em>}
  </>
}

function ResumeEntry({ item, kind }) {
  const points = item.bullets.filter(point => point.text.trim())
  return <div className="record">
    <EntryHeading item={item} kind={kind} />
    {points.length > 0 && <ul>{points.map(point => <li key={point.id}>{point.text}</li>)}</ul>}
  </div>
}

export default function Preview({ draft, font = 'Classic', onFontChange }) {
  const [zoom, setZoom] = useState(100)
  return <div className="preview">
    <div className="row toolbar">
      <h2>Live preview</h2>
      <label className="font-picker" title="Résumé font">
        <Type aria-hidden="true" />
        <select aria-label="Résumé font" value={font} onChange={event => onFontChange(event.target.value)}>
          {Object.entries(fonts).map(([name, family]) =>
            <option key={name} style={{ fontFamily: family }}>{name}</option>
          )}
        </select>
        <ChevronDown aria-hidden="true" />
      </label>
      <span>A4</span>
      <div className="zoom">
        <button aria-label="Zoom out" disabled={zoom <= 60} onClick={() => setZoom(zoom - 10)}><Minus /></button>
        <button title="Fit to width" onClick={() => setZoom(100)}>{zoom}%</button>
        <button aria-label="Zoom in" disabled={zoom >= 160} onClick={() => setZoom(zoom + 10)}><Plus /></button>
      </div>
    </div>
    <div className="viewport">
      <div className="sheet" style={{ width: zoom + '%' }}>
        <article style={{ fontFamily: fonts[font] }} className={font === 'Classic' ? 'classic' : undefined}>
          <ContactHeader contact={draft.contact} />
          {visibleSections(draft).map(s =>
            <section key={s.id} className={s.kind}>
              <h2>{s.name}</h2>
              {s.entries.map(item => <ResumeEntry key={item.id} item={item} kind={s.kind} />)}
            </section>
          )}
        </article>
      </div>
    </div>
  </div>
}
