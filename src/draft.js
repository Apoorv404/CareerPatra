import { formatScore, scoreTypes } from './education.js'

// Keep the original storage key so returning users can open their saved draft.
const key = 'folio.draft.v1'

export const platforms = ['GitHub', 'LinkedIn', 'HackerRank', 'LeetCode', 'Portfolio']

export function profile(label, url = '') {
  return { id: crypto.randomUUID(), label, url }
}

export function webLink(value) {
  const input = value?.trim()
  if (!input) return null
  try {
    const url = new URL(input.includes(':') ? input : 'https://' + input)
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url.href : null
  } catch {
    return null
  }
}

export function extraSections() {
  return [section('Certifications', 'certifications'), section('Honours and Awards', 'awards')]
}

export function emptyDraft(name = '') {
  return {
    contact: {
      name, location: '', email: '', phone: '',
      links: ['GitHub', 'LinkedIn', 'Portfolio'].map(label => profile(label)),
    },
    sections: [
      section('Education', 'education', [{ ...entry(), scoreType: 'CGPA' }]),
      section('Experience', 'experience', [entry('', '', '', [''])]),
      section('Projects', 'projects', [entry('', '', '', [''])]),
      section('Skills', 'skills'),
      ...extraSections(),
    ],
  }
}

function upgradeDraft(draft) {
  const { github, website, ...contact } = draft.contact
  if (!contact.links) {
    contact.links = [profile('GitHub', github), profile('Portfolio', website)].filter(link => link.url)
  }
  const missing = extraSections().filter(extra => !draft.sections.some(s => s.kind === extra.kind))
  return { ...draft, contact, sections: [...draft.sections, ...missing] }
}

export function bullet(text = '') {
  return { id: crypto.randomUUID(), text }
}

export function entry(title = '', detail = '', dates = '', points = []) {
  return { id: crypto.randomUUID(), title, detail, dates, bullets: points.map(bullet) }
}

export function section(name = 'New section', kind = 'custom', entries = [entry()]) {
  return { id: crypto.randomUUID(), name, kind, visible: true, entries }
}

export function replace(items, updated) {
  return items.map(item => item.id === updated.id ? updated : item)
}

export function remove(items, id) {
  return items.filter(item => item.id !== id)
}

export function moveSection(sections, id, step) {
  const from = sections.findIndex(item => item.id === id)
  const to = from + step
  if (from < 0 || to < 0 || to >= sections.length) return sections

  const next = [...sections]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

const educationFields = ['location', 'fieldOfStudy', 'startDate', 'graduationDate']

function hasContent(item, kind) {
  if (item.title.trim() || item.detail.trim() || item.dates.trim() || webLink(item.url)) return true
  if (item.bullets.some(point => point.text.trim())) return true
  return kind === 'education' && (educationFields.some(key => item[key]?.trim()) || formatScore(item))
}

export function visibleSections(draft) {
  return draft.sections.filter(s => s.visible).map(s => ({
    ...s,
    entries: s.entries.filter(item => hasContent(item, s.kind)),
  })).filter(s => s.entries.length > 0)
}

function hasStrings(item, keys) {
  return keys.every(key => typeof item?.[key] === 'string')
}

function validEntry(item) {
  return hasStrings(item, ['id', 'title', 'detail', 'dates']) &&
    [...educationFields, 'score', 'url'].every(key => item[key] === undefined || typeof item[key] === 'string') &&
    (item.scoreType === undefined || scoreTypes.includes(item.scoreType)) &&
    Array.isArray(item.bullets) && item.bullets.every(b => hasStrings(b, ['id', 'text']))
}

function validDraft(value) {
  const contact = value?.contact
  const linksValid = Array.isArray(contact?.links)
    ? contact.links.every(link => hasStrings(link, ['id', 'label', 'url']))
    : hasStrings(contact, ['website', 'github'])
  return linksValid && hasStrings(contact, ['name', 'location', 'email', 'phone']) &&
    Array.isArray(value.sections) && value.sections.every(s =>
      hasStrings(s, ['id', 'name', 'kind']) && typeof s.visible === 'boolean' &&
      Array.isArray(s.entries) && s.entries.every(validEntry)
    )
}

export function loadDraft(storage = window) {
  try {
    const value = JSON.parse(storage.localStorage.getItem(key))
    return validDraft(value) ? upgradeDraft(value) : null
  } catch {
    return null
  }
}

export function saveDraft(draft, storage = window) {
  try {
    storage.localStorage.setItem(key, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}
