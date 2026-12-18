import { formatScore } from './education.js'
import { educationFields, entry, extraSections, profile, profilePrefixes, skillCategory, validDraft } from '../../shared/draft.js'

// Keep the original storage key so returning users can open their saved draft.
const key = 'folio.draft.v1'

export { platforms, profilePrefixes } from '../../shared/draft.js'

// The suggested part belongs to the editor until a user adds a destination.
export function profileInput(label, value) {
  const prefix = Object.hasOwn(profilePrefixes, label) ? profilePrefixes[label] : ''

  // A pasted full address replaces the suggestion, even without selecting it.
  if (prefix && value.startsWith(prefix)) {
    const suffix = value.slice(prefix.length).trim()
    const domain = prefix.slice('https://'.length).split('/')[0]
    if (/^https?:\/\//i.test(suffix)) value = suffix
    else if (domain && suffix.replace(/^www\./i, '').startsWith(domain + '/')) {
      value = 'https://' + suffix
    }
  }

  if (prefix.startsWith(value.trim())) return { starter: value, url: '' }
  return { starter: '', url: value }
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

function upgradeDraft(draft) {
  const { github, website, ...contact } = draft.contact
  if (!contact.links) {
    contact.links = [profile('GitHub', github), profile('Portfolio', website)].filter(link => link.url)
  }
  const missing = extraSections().filter(extra => !draft.sections.some(s => s.kind === extra.kind))
  return { ...draft, contact, sections: [...draft.sections, ...missing] }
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

function hasContent(item, kind) {
  if (kind === 'experience' && item.location?.trim()) return true
  if (kind === 'skills' && skillCategory(item.title)) {
    return item.detail.trim() || item.bullets.some(point => point.text.trim())
  }
  if (item.title.trim() || item.detail.trim() || item.dates.trim() || webLink(item.url)) return true
  if (item.bullets.some(point => point.text.trim())) return true
  return kind === 'education' && (educationFields.some(key => item[key]?.trim()) || formatScore(item))
}

export function addSkillCategory(entries, title) {
  // Reuse the empty row a new résumé starts with, keeping its stable ID.
  const blank = entries.find(item => !item.title && !item.detail && !item.dates && !item.bullets.length)
  const added = blank ? { ...blank, title } : entry(title)
  return { added, entries: blank ? replace(entries, added) : [...entries, added] }
}

export function visibleSections(draft) {
  return draft.sections.filter(s => s.visible).map(s => ({
    ...s,
    entries: s.entries.filter(item => hasContent(item, s.kind)),
  })).filter(s => s.entries.length > 0)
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
