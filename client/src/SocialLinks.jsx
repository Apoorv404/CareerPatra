import { useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown, CodeXml, Github, Globe, Linkedin, Plus, SquareCode, X } from 'lucide-react'
import { duplicatePlatform, profile } from '../../shared/draft.js'
import { platforms, profileInput, profilePrefixes, remove, replace, webLink } from './draft'
import './social.css'
import { profileExamples } from './examples'
import ReorderList from './ReorderList'

const icons = { GitHub: Github, LinkedIn: Linkedin, HackerRank: SquareCode, LeetCode: CodeXml, Portfolio: Globe }

function ProfileRow({ link, links, change, onRemove, autoFocus, showIcons, handle }) {
  const input = useRef(null)
  const [starter, setStarter] = useState('')
  const [rejected, setRejected] = useState(null)
  const custom = !platforms.includes(link.label)
  const Icon = custom ? Globe : icons[link.label]
  const example = custom ? 'example.com/username' : profileExamples[link.label]
  const name = link.label.trim() || 'custom link'
  const conflict = duplicatePlatform(links, link)
  const message = rejected?.message || (conflict && 'This platform is already in use. Change or remove one link.')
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
    setRejected(null)
    change({ ...link, label })
    if (label) {
      input.current.focus()
      if (!link.url) setStarter(profilePrefixes[label])
    }
  }

  function edit(field, value) {
    const candidate = { ...link, [field]: value }
    const reserved = field === 'label' && platforms.includes(value.trim())
    const edited = field === 'label' ? { ...candidate, url: '' } : { ...candidate, label: '' }
    if (reserved || duplicatePlatform(links, edited)) {
      setRejected({ field, value, message: reserved
        ? 'Choose this platform from the list.'
        : 'This platform is already in use. Enter a different one.' })
      return
    }
    setRejected(null)
    change(candidate)
  }

  function finishEdit() {
    setStarter('')
    if (rejected?.field) setRejected({ message: rejected.message + ' The change was not saved.' })
  }

  function editUrl(value) {
    const next = profileInput(link.label, value)
    setStarter(next.starter)
    edit('url', next.url)
  }

  return <>
    <div className="social-row">
      {handle}
      <div className={custom ? 'social-input custom-platform' : 'social-input'}>
        <div className="platform">
          {showIcons && <Icon aria-hidden="true" />}
          <select aria-label="Platform" value={custom ? '' : link.label}
            onChange={event => selectPlatform(event.target.value)}>
            {platforms.map(label => <option key={label}
              disabled={duplicatePlatform(links, { id: link.id, label, url: '' })}>{label}</option>)}
            <option value="">Custom</option>
          </select>
          <ChevronDown aria-hidden="true" />
        </div>
        {custom && <input className="custom-name" aria-label="Custom platform name" placeholder="Platform name (e.g. Behance)"
          autoFocus={!link.label} value={rejected?.field === 'label' ? rejected.value : link.label}
          aria-invalid={rejected?.field === 'label' || conflict} aria-describedby={message ? errorId : undefined}
          onChange={event => edit('label', event.target.value)} onBlur={finishEdit} />}
        <input id={link.id + '-url'} ref={input} autoFocus={autoFocus && !custom} aria-label={name + ' URL'} inputMode="url" spellCheck={false}
          placeholder={example} value={rejected?.field === 'url' ? rejected.value : link.url || starter}
          aria-invalid={invalid || rejected?.field === 'url' || conflict}
          aria-describedby={invalid || message ? errorId : undefined}
          onMouseDown={focusEmptyField}
          onFocus={() => { if (!link.url && !custom) setStarter(profilePrefixes[link.label]) }}
          onBlur={finishEdit}
          onChange={event => editUrl(event.target.value)} />
        {href && <a href={href} target="_blank" rel="noreferrer" aria-label={'Open ' + link.label}
          title={href}><ArrowUpRight /></a>}
      </div>
      <button className="tool" aria-label={'Remove ' + name} title="Remove link" onClick={onRemove}>
        <X />
      </button>
    </div>
    {(message || invalid) && <small role="alert" id={errorId} className="danger">
      {message || 'Enter a web address such as ' + example + '.'}
    </small>}
  </>
}

export function ProfileEditor({ links, showIcons = true, editContact }) {
  const update = links => editContact({ links })
  const [addedId, setAddedId] = useState(null)
  const next = platforms.find(label => !duplicatePlatform(links, { label, url: '' })) ?? ''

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
    <ReorderList items={links} onChange={update} rowClass="social-item" getName={link => link.label || 'custom link'}>
      {(link, i, handle) => <ProfileRow link={link} links={links} handle={handle}
        showIcons={showIcons} autoFocus={link.id === addedId}
        change={updated => update(replace(links, updated))}
        onRemove={() => update(remove(links, link.id))} />}
    </ReorderList>
  </div>
}

export function ProfileLinks({ links, showIcons = true }) {
  const visible = []
  return <div className="profile-links">
    {links.map(link => {
      const href = webLink(link.url)
      if (!href || !link.label.trim() || duplicatePlatform(visible, link)) return null
      visible.push(link)
      const Icon = platforms.includes(link.label) ? icons[link.label] : Globe
      return <a key={link.id} href={href} title={href} target="_blank" rel="noreferrer">
        {showIcons && <Icon aria-hidden="true" />}{link.label.trim()}
      </a>
    })}
  </div>
}
