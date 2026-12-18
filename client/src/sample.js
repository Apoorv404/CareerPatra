import { entry, section, profile, emptyDraft } from '../../shared/draft.js'
import { loadDraft } from './draft.js'
import { examples } from './examples.js'

// Historical values only for matching old auto-saved drafts, never editor hints.
const legacyContact = {
  name: 'Ananya Deshmukh', location: 'Pune, Maharashtra',
  email: 'ananya.deshmukh@example.com', phone: '+91 00000 00000',
}
const legacyProfiles = {
  GitHub: 'github.com/ananya-example',
  LinkedIn: 'linkedin.com/in/ananya-example',
  Portfolio: 'ananya.example.com',
}

function exampleEntry(kind, bullets = []) {
  const { bullet, ...fields } = examples[kind]
  // The original demo kept the organisation and location in a single field.
  if (kind === 'experience') {
    fields.detail += ' · ' + fields.location
    delete fields.location
  }
  return { ...entry('', '', '', bullets), ...fields }
}

// Previous versions automatically saved this demo, even if nobody edited it.
export function sampleDraft() {
  return {
    contact: {
      ...legacyContact,
      links: Object.entries(legacyProfiles).map(([name, url]) => profile(name, url)),
    },
    sections: [
      section('Education', 'education', [
        exampleEntry('education', [
          examples.education.bullet,
          'Relevant coursework: Data Structures, Machine Learning, Database Systems',
        ]),
      ]),
      section('Experience', 'experience', [
        exampleEntry('experience', [
          examples.experience.bullet,
          'Reduced median response time by 28% by optimising PostgreSQL queries.',
          'Added 42 integration tests for authentication and user profile endpoints.',
        ]),
        entry('Student Mentor', examples.education.title + ' · Pune', 'Jan 2025 – Apr 2025', [
          'Led weekly Python labs for 45 first-year engineering students.',
          'Automated assignment checks, saving faculty four hours per week.',
        ]),
      ]),
      section('Projects', 'projects', [
        {
          ...exampleEntry('projects', [
            examples.projects.bullet,
            'Tested route search with 60 students and added Marathi stop names based on their feedback.',
          ]),
          url: 'https://' + legacyProfiles.GitHub + '/pune-bus-saathi',
        },
        entry('Mandi Price Tracker', 'Python, FastAPI, Docker', 'Nov 2024', [
          'Built an API to compare onion prices across 15 mandis in Maharashtra.',
          'Added 120 tests for price calculations, missing records and unit conversions.',
        ]),
      ]),
      section('Skills', 'skills', [
        entry(examples.skills.title, examples.skills.detail),
        entry('Frameworks', 'React, Node.js, Express, FastAPI'),
        entry('Tools', 'Git, Docker, PostgreSQL, AWS, Linux'),
      ]),
      section('Certifications', 'certifications', [exampleEntry('certifications')]),
      section('Honours and Awards', 'awards', [exampleEntry('awards')]),
    ],
  }
}

export function savedGuestDraft(storage = window) {
  const saved = loadDraft(storage)
  if (!saved) return null

  // Recognise the complete previous demo, ignoring its randomly generated IDs.
  // If someone edited any section, keep their draft exactly as saved.
  const content = sections => JSON.stringify(sections, (key, value) => key === 'id' ? undefined : value)
  if (content(saved.sections) !== content(sampleDraft().sections)) return saved

  const draft = emptyDraft()
  draft.contact.title = saved.contact.title ?? ''
  for (const key of Object.keys(legacyContact)) {
    if (saved.contact[key] !== legacyContact[key]) draft.contact[key] = saved.contact[key]
  }
  draft.contact.showSocialIcons = saved.contact.showSocialIcons ?? true
  draft.contact.links = saved.contact.links.map(link =>
    link.url === legacyProfiles[link.label] ? { ...link, url: '' } : link
  )
  return draft
}

export function initialDraft(storage = window) {
  return savedGuestDraft(storage) ?? emptyDraft()
}
