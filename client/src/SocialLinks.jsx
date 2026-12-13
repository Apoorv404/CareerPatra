import { ArrowUpRight, ChevronDown, CodeXml, Github, Globe, Linkedin, Plus, SquareCode, X } from 'lucide-react'
import { profile } from '../../shared/draft.js'
import { platforms, remove, replace, webLink } from './draft'
import './social.css'
import { profileExamples } from './examples'

const icons = { GitHub: Github, LinkedIn: Linkedin, HackerRank: SquareCode, LeetCode: CodeXml, Portfolio: Globe }

function ProfileRow({ link, change, onRemove }) {
  const Icon = icons[link.label] || Globe
  const href = webLink(link.url)
  const invalid = Boolean(link.url.trim() && !href)
  const errorId = 'url-error-' + link.id

  return <div>
    <div className="social-row">
      <div className="social-input">
        <div className="platform">
          <Icon aria-hidden="true" />
          <select aria-label="Platform" value={link.label}
            onChange={event => change({ ...link, label: event.target.value })}>
            {platforms.map(name => <option key={name}>{name}</option>)}
          </select>
          <ChevronDown aria-hidden="true" />
        </div>
        <input aria-label={link.label + ' URL'} inputMode="url" spellCheck={false}
          placeholder={profileExamples[link.label]} value={link.url} aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          onChange={event => change({ ...link, url: event.target.value })} />
        {href && <a href={href} target="_blank" rel="noreferrer" aria-label={'Open ' + link.label}
          title={href}><ArrowUpRight /></a>}
      </div>
      <button className="tool" aria-label={'Remove ' + link.label} title="Remove link" onClick={onRemove}>
        <X />
      </button>
    </div>
    {invalid && <small id={errorId} className="danger">Enter a web address such as {profileExamples[link.label]}.</small>}
  </div>
}

export function ProfileEditor({ links, update }) {
  const next = platforms.find(name => !links.some(link => link.label === name))
  return <div className="social">
    <div className="row">
      <strong>Social links <span>{links.length} / {platforms.length}</span></strong>
      <button className="link" disabled={links.length >= platforms.length}
        onClick={() => update([...links, profile(next)])}><Plus />Add link</button>
    </div>
    {links.map(link => <ProfileRow key={link.id} link={link}
      change={updated => update(replace(links, updated))}
      onRemove={() => update(remove(links, link.id))} />)}
  </div>
}

export function ProfileLinks({ links }) {
  return <div className="profile-links">
    {links.map(link => {
      const href = webLink(link.url)
      if (!href) return null
      const Icon = icons[link.label] || Globe
      return <a key={link.id} href={href} title={href} target="_blank" rel="noreferrer">
        <Icon aria-hidden="true" />{link.label}
      </a>
    })}
  </div>
}
