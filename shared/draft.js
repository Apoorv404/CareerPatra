export const scoreTypes = ['GPA', 'CGPA', 'Percentage']

export const educationFields = ['location', 'fieldOfStudy', 'startDate', 'graduationDate']

export const skillCategories = ['Programming Languages', 'Libraries/Frameworks', 'Tools / Platforms', 'Databases']

export function skillCategory(title) {
  const key = title.replace(/\s+/g, '').toLowerCase()
  return skillCategories.find(name => name.replace(/\s+/g, '').toLowerCase() === key)
}

export function profile(label, url = '') {
  return { id: crypto.randomUUID(), label, url }
}

export const profilePrefixes = {
  GitHub: 'https://github.com/',
  LinkedIn: 'https://linkedin.com/in/',
  HackerRank: 'https://hackerrank.com/profile/',
  LeetCode: 'https://leetcode.com/u/',
  Portfolio: 'https://',
}

export const platforms = Object.keys(profilePrefixes)
const domains = new Map(platforms.filter(name => name !== 'Portfolio')
  .map(name => [new URL(profilePrefixes[name]).hostname, name.toLowerCase()]))

function platformKeys({ label, url }) {
  const keys = new Set()
  const name = label.normalize('NFKC').replace(/\s/g, '').toLowerCase()
  if (name) keys.add(name)
  if (!url.trim()) return keys
  let address
  try {
    address = new URL(url.includes(':') ? url.trim() : 'https://' + url.trim())
  } catch {
    return keys
  }
  if (address && ['https:', 'http:'].includes(address.protocol)) {
    const host = address.hostname.replace(/^www\./, '').replace(/\.$/, '')
    if (host.includes('.')) {
      const domain = [...domains.keys()].find(site => host === site || host.endsWith('.' + site))
      keys.add(domains.get(domain) ?? host)
    }
  }
  return keys
}

export function duplicatePlatform(links, candidate) {
  const keys = platformKeys(candidate)
  return links.some(link => link.id !== candidate.id &&
    [...platformKeys(link)].some(key => keys.has(key)))
}

// Older drafts can retain existing conflicts while their owners correct them.
export function repeatedPlatforms(links) {
  const seen = new Set()
  const repeated = new Set()
  for (const link of links) {
    for (const key of platformKeys(link)) {
      if (seen.has(key)) repeated.add(key)
      seen.add(key)
    }
  }
  return repeated
}

export function extraSections() {
  return [section('Certifications', 'certifications'), section('Honours and Awards', 'awards')]
}

export function emptyDraft(name = '') {
  return {
    contact: {
      name, title: '', location: '', email: '', phone: '',
      showSocialIcons: true,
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

export function bullet(text = '') {
  return { id: crypto.randomUUID(), text }
}

export function entry(title = '', detail = '', dates = '', points = []) {
  return { id: crypto.randomUUID(), title, detail, dates, bullets: points.map(bullet) }
}

export function section(name = 'New section', kind = 'custom', entries = [entry()]) {
  return { id: crypto.randomUUID(), name, kind, visible: true, entries }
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

export function validDraft(value) {
  const contact = value?.contact
  const linksValid = Array.isArray(contact?.links)
    ? contact.links.every(link => hasStrings(link, ['id', 'label', 'url']))
    : hasStrings(contact, ['website', 'github'])
  if (contact?.showSocialIcons !== undefined && typeof contact.showSocialIcons !== 'boolean') return false
  if (contact?.title !== undefined && typeof contact.title !== 'string') return false
  return linksValid && hasStrings(contact, ['name', 'location', 'email', 'phone']) &&
    Array.isArray(value.sections) && value.sections.every(s =>
      hasStrings(s, ['id', 'name', 'kind']) && typeof s.visible === 'boolean' &&
      Array.isArray(s.entries) && s.entries.every(validEntry)
    )
}
