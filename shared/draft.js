export const scoreTypes = ['GPA', 'CGPA', 'Percentage']

export const educationFields = ['location', 'fieldOfStudy', 'startDate', 'graduationDate']

export function profile(label, url = '') {
  return { id: crypto.randomUUID(), label, url }
}

export function extraSections() {
  return [section('Certifications', 'certifications'), section('Honours and Awards', 'awards')]
}

export function emptyDraft(name = '') {
  return {
    contact: {
      name, location: '', email: '', phone: '',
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
  return linksValid && hasStrings(contact, ['name', 'location', 'email', 'phone']) &&
    Array.isArray(value.sections) && value.sections.every(s =>
      hasStrings(s, ['id', 'name', 'kind']) && typeof s.visible === 'boolean' &&
      Array.isArray(s.entries) && s.entries.every(validEntry)
    )
}
