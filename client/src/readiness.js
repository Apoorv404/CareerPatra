import { visibleSections } from './draft.js'
import {
  describeBullet, meaningful, normalize, skillCoverage, spellingIssue, timeline,
  validEmail, validLink, validPhone,
} from './readinessChecks.js'

function category(name, ...checks) {
  const sum = key => checks.reduce((total, check) => total + check[key], 0)
  return { name, score: sum('score'), max: sum('max'), checks }
}

function check(max, passed, label, tip, targets) {
  return { max, score: passed ? max : 0, label, tip, targets: passed ? [] : targets }
}

// Round down so an unresolved issue always has a visible deduction.
function coverage(max, rows, passes, label, tip, target, fallback) {
  if (!rows.length) return check(max, false, label, tip, fallback)
  const missing = rows.filter(row => !passes(row))
  const score = Math.floor(max * (rows.length - missing.length) / rows.length)
  const targets = [...new Map(missing.map(row => {
    const next = target(row)
    return [next.id, next]
  })).values()]
  return { max, score, label, tip, targets }
}

function destination(section, item, field, point) {
  const label = section.name.trim() || 'Untitled section'
  const sectionId = section.id
  if (!section.visible) return { sectionId, id: sectionId + '-visibility', label: label + ' · Hidden' }
  if (field === 'name') return { sectionId, id: sectionId + '-name', label }
  if (!item) return { sectionId, id: sectionId + '-add', label: label + ' · Add entry' }
  const entry = item.title.trim() || 'Entry ' + (section.entries.indexOf(item) + 1)
  const number = point ? ' · Bullet ' + (item.bullets.indexOf(point) + 1) : ''
  return { sectionId, id: (point?.id ?? item.id) + '-' + field, label: label + ' · ' + entry + number }
}

function bulletTarget({ section, item, point }) {
  const bullet = point ?? item.bullets[0]
  return destination(section, item, bullet ? 'text' : 'add-bullet', bullet)
}

export function atsReadiness(draft) {
  const { contact, sections } = draft
  const visible = visibleSections(draft)
  // Preserve editor entry numbers even where the preview has skipped blank rows.
  const originals = new Map(sections.map(section => [section.id, section]))
  const rows = visible.flatMap(s => s.entries.map(item => ({ section: originals.get(s.id), item })))

  const education = rows.filter(({ section }) => section.kind === 'education').map(row => ({ ...row, ...timeline(row) }))
  const work = rows.filter(({ section }) => ['experience', 'projects'].includes(section.kind))
    .map(row => {
      const points = row.item.bullets.filter(point => point.text.trim())
        .map(point => ({ ...row, point, ...describeBullet(point.text) }))
      return { ...row, ...timeline(row), points }
    })
  const bullets = work.flatMap(row => row.points)
  const skills = rows.filter(({ section }) => section.kind === 'skills')
  const { count, missing } = skillCoverage(skills, work)

  const contactField = field => [{ sectionId: 'contact', id: 'contact-' + field, label: 'Edit ' + field }]
  const field = key => ({ section, item }) => destination(section, item, key)
  const start = (kind, key = 'title') => sections.filter(s => s.kind === kind)
    .map(s => destination(s, s.entries[0], key))
  const startWork = [...start('experience'), ...start('projects')]
  const startBullet = work.length ? [bulletTarget(work[0])] : startWork
  const editSkills = skills.length ? [field('detail')(skills[0])] : start('skills', 'detail')
  const bulletCheck = (max, passes, label, tip) =>
    coverage(max, bullets, passes, label, tip, bulletTarget, startBullet)

  const links = [
    ...(contact.links ?? []).filter(link => link.url.trim()).map(link => ({
      url: link.url, target: { sectionId: 'contact', id: link.id + '-url', label: link.label || 'Profile URL' },
    })),
    ...rows.filter(({ section, item }) => ['projects', 'certifications', 'awards'].includes(section.kind) && item.url?.trim())
      .map(row => ({ url: row.item.url, target: field('url')(row) })),
  ]
  const email = validEmail(contact.email)
  const phone = validPhone(contact.phone)
  const headings = new Set()
  function uniqueHeading(section) {
    const name = normalize(section.name)
    if (!name || !/\p{L}/u.test(name) || name === 'new section' || headings.has(name)) return false
    headings.add(name)
    return true
  }

  const prose = [
    { text: contact.title ?? '', target: contactField('title')[0] },
    ...rows.map(row => ({ text: row.item.title, target: field('title')(row) })),
    ...bullets.map(row => ({ text: row.point.text, target: bulletTarget(row) })),
  ].filter(line => line.text.trim())
  const misspelled = prose.map(line => ({ ...line, issue: spellingIssue(line.text) })).filter(line => line.issue)
  const mixedTense = work.filter(row => !row.current && row.points.some(b => b.past))
    .flatMap(row => row.points.filter(b => b.present))
  const seen = new Set()
  const openings = new Map()
  for (const b of bullets) {
    b.duplicate = seen.has(b.key)
    seen.add(b.key)
    openings.set(b.first, (openings.get(b.first) ?? 0) + 1)
  }

  const categories = [
    category('Contact details and links',
      check(2, meaningful(contact.name), 'Name', 'Replace the placeholder with your name.', contactField('name')),
      check(3, email, 'Email', 'Enter your email address and replace any example domain.', contactField('email')),
      check(2, phone, 'Phone', 'Check the number for placeholder digits. Use 7 to 15 digits.', contactField('phone')),
      links.length
        ? coverage(3, links, link => validLink(link.url), 'Link format and placeholders',
          'Replace example or invalid URLs with real destinations, or remove the links.', link => link.target)
        : check(3, email || phone, 'Contact method', 'Provide an email or phone number. Links are optional.',
          [...contactField('email'), ...contactField('phone')])),
    category('Structure and readability',
      coverage(5, education, ({ item }) => meaningful(item.title) && meaningful(item.detail),
        'Education', 'Include your institution and qualification.',
        row => field(meaningful(row.item.title) ? 'detail' : 'title')(row), start('education')),
      coverage(5, work, ({ item }) => meaningful(item.title), 'Experience or projects',
        'Name each job, internship or project. Projects and jobs count equally.', field('title'), startWork),
      coverage(4, visible, uniqueHeading, 'Distinct section headings',
        'Give each visible section a distinct heading. Replace “New section”.',
        s => destination(s, null, 'name'), startWork)),
    category('Experience and project quality',
      coverage(4, work, ({ item }) => meaningful(item.detail), 'Organisation or technologies',
        'Name your employer or the technologies used for the project.', field('detail'), startWork),
      coverage(4, work, row => row.points.length, 'Bullet coverage',
        'Add a bullet describing your contribution to each role or project.', bulletTarget, startWork),
      bulletCheck(8, b => b.descriptive, 'Specific descriptions',
        'Explain what you did and how. Use at least five distinct words and replace vague phrases like “various tasks”.'),
      bulletCheck(3, b => b.concise, 'Concise bullets',
        'Keep each bullet to 35 words or fewer. Split separate contributions.')),
    category('Action verbs and impact',
      bulletCheck(7, b => b.action, 'Action verbs',
        'Start with an action verb such as “Built”, “Organised” or “Led”. This English verb check may miss some verbs.'),
      bulletCheck(7, b => b.impact, 'Evidence of impact',
        'Where relevant, describe what changed or who benefited. Use numbers only when you can verify them.')),
    category('Skills in context',
      { max: 6, score: Math.min(3, count) * 2, label: 'Three distinct skills',
        tip: 'List at least three specific skills, separated by commas or in individual bullets.', targets: editSkills },
      { max: 8, score: count ? Math.floor(8 * (count - missing.length) / count) : 0,
        label: 'Skills used in roles or projects',
        tip: count ? (count - missing.length) + ' of ' + count + ' named in your work or projects. Where accurate, show how you used ' +
          missing.slice(0, 3).join(', ') + (missing.length > 3 ? ' or other listed skills.' : '.') :
          'List skills that you used in a job or project.',
        targets: count ? [...work.map(bulletTarget), ...editSkills] : editSkills }),
    category('Grammar, spelling and consistency',
      check(4, prose.length && !misspelled.length, 'Common spelling issues',
        misspelled[0]?.issue ?? 'Add a professional title or a role to check its spelling.',
        misspelled.length ? [misspelled[0].target] : contactField('title')),
      bulletCheck(3, b => !/\b([a-z]+)\s+\1\b/i.test(b.point.text) && !/^[a-z]/.test(b.point.text.trim()),
        'Capitalisation and repeated words', 'Start the bullet with a capital letter and remove accidental word repetitions.'),
      check(3, bullets.length && !mixedTense.length, 'Consistent verb tense',
        mixedTense.length ? 'This entry mixes past and present verbs. If the work is complete, use past tense for “' +
          mixedTense[0].first + '”.' : 'Use consistent tense for completed work.',
        mixedTense.length ? [bulletTarget(mixedTense[0])] : startBullet)),
    category('Repetition and content quality',
      bulletCheck(4, b => !b.duplicate, 'Distinct contributions',
        'This repeats another bullet. Describe a different contribution or remove the duplicate.'),
      bulletCheck(3, b => openings.get(b.first) < 3 || openings.get(b.first) <= bullets.length / 3,
        'Varied openings', 'Vary the repeated opening verb where a more specific action fits.'),
      bulletCheck(3, b => !b.sample, 'Template wording',
        'This matches an InkMyCV example or placeholder. Verify the facts and describe your own contribution.')),
    category('Dates and chronology',
      coverage(3, education, row => row.dated, 'Graduation year',
        'Include your graduation year or expected year.', field('graduation'), start('education', 'graduation')),
      coverage(3, work, row => row.dated, 'Role or project dates',
        'Include a four-digit year in the dates.', field('dates'), startWork),
      coverage(3, [...education, ...work], row => row.dated && !row.reversed, 'Date ranges',
        'Include a year and check that the end date is on or after the start date.',
        row => field(row.section.kind === 'education' ? 'graduation' : 'dates')(row), startWork)),
  ]
  return { score: categories.reduce((total, group) => total + group.score, 0), categories }
}
