import { useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown, CodeXml, Github, Globe, Linkedin, Plus, SquareCode, X } from 'lucide-react'
import { profile } from '../../shared/draft.js'
import { platforms, profileInput, profilePrefixes, remove, replace, webLink } from './draft'
import './social.css'
import { profileExamples } from './examples'

const icons = { GitHub: Github, LinkedIn: Linkedin, HackerRank: SquareCode, LeetCode: CodeXml, Portfolio: Globe }

function ProfileRow({ link, change, onRemove, autoFocus, showIcons }) {
  const input = useRef(null)
  const [starter, setStarter] = useState('')
  const Icon = icons[link.label] || Globe
  const href = webLink(link.url)
  const invalid = Boolean(link.url.trim() && !href)
  const errorId = 'url-error-' + link.id

  // The browser would otherwise place the caret where the first click landed.
  function focusEmptyField(event) {
    const field = event.currentTarget
    if (event.button !== 0 || link.url || field === document.activeElement) return
    event.preventDefault()
    field.focus()
  }

  function selectPlatform(label) {
    change({ ...link, label })
    input.current.focus()
    if (!link.url) setStarter(profilePrefixes[label])
  }

  function editUrl(value) {
    const next = profileInput(link.label, value)
    setStarter(next.starter)
    if (next.url !== link.url) change({ ...link, url: next.url })
  }

  return <div>
    <div className="social-row">
      <div className="social-input">
        <div className="platform">
          {showIcons && <Icon aria-hidden="true" />}
          <select aria-label="Platform" value={link.label}
            onChange={event => selectPlatform(event.target.value)}>
            {platforms.map(name => <option key={name}>{name}</option>)}
          </select>
          <ChevronDown aria-hidden="true" />
        </div>
        <input ref={input} autoFocus={autoFocus} aria-label={link.label + ' URL'} inputMode="url" spellCheck={false}
          placeholder={profileExamples[link.label]} value={link.url || starter} aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          onMouseDown={focusEmptyField}
          onFocus={() => { if (!link.url) setStarter(profilePrefixes[link.label] || '') }}
          onBlur={() => setStarter('')}
          onChange={event => editUrl(event.target.value)} />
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

export function ProfileEditor({ links, showIcons = true, editContact }) {
  const update = links => editContact({ links })
  const [addedId, setAddedId] = useState(null)
  const next = platforms.find(name => !links.some(link => link.label === name))

  function addLink() {
    const added = profile(next)
    setAddedId(added.id)
    update([...links, added])
  }

  return <div className="social">
    <div className="row social-heading">
      <strong>Social links <span>{links.length} / {platforms.length}</span></strong>
      <label className="icon-choice">
        <input type="checkbox" role="switch" checked={showIcons}
          onChange={event => editContact({ showSocialIcons: event.target.checked })} />
        Show icons
      </label>
      <button className="link" disabled={links.length >= platforms.length}
        onClick={addLink}><Plus />Add link</button>
    </div>
    {links.map(link => <ProfileRow key={link.id} link={link} showIcons={showIcons} autoFocus={link.id === addedId}
      change={updated => update(replace(links, updated))}
      onRemove={() => update(remove(links, link.id))} />)}
  </div>
}

export function ProfileLinks({ links, showIcons = true }) {
  return <div className="profile-links">
    {links.map(link => {
      const href = webLink(link.url)
      if (!href) return null
      const Icon = icons[link.label] || Globe
      return <a key={link.id} href={href} title={href} target="_blank" rel="noreferrer">
        {showIcons && <Icon aria-hidden="true" />}{link.label}
      </a>
    })}
  </div>
}
