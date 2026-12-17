import test from 'node:test'
import assert from 'node:assert/strict'
import { bullet, emptyDraft, entry, profile, section } from '../../shared/draft.js'
import { atsReadiness } from '../src/readiness.js'
import { sampleDraft } from '../src/sample.js'

function rule(draft, label) {
  return atsReadiness(draft).categories.flatMap(group => group.checks).find(check => check.label === label)
}

function completeDraft() {
  const draft = emptyDraft('ईशा')
  Object.assign(draft.contact, { email: 'isha@domain.in', phone: '+91 (91234) 56789' })
  const [school, work, projects, skills] = draft.sections
  school.entries = [entry('City Institute', 'BSc', '2020 – 2023')]
  work.entries = [entry('Analyst', 'City Labs', 'Jun 2023 – Present',
    ['Built Python and SQL reports for 30 clients using Docker.'])]
  projects.entries = [entry('Analytics', 'Python, Docker, SQL', '2022',
    ['Reduced reporting delays by automating daily imports.'])]
  skills.entries = [entry('Data', 'Python, SQL, Docker')]
  return draft
}

test('eight categories total 100 and every blank check has a next step', () => {
  const draft = emptyDraft('   ')
  const { score, categories } = atsReadiness(draft)
  assert.equal(score, 0)
  assert.deepEqual(categories.map(group => group.max), [10, 14, 19, 14, 14, 10, 10, 9])
  assert.equal(categories.reduce((sum, group) => sum + group.max, 0), 100)
  for (const check of categories.flatMap(group => group.checks)) {
    assert.ok(check.tip && check.targets.length, check.label)
  }
  assert.deepEqual(rule(draft, 'Experience or projects').targets.map(target => target.sectionId),
    draft.sections.slice(1, 3).map(s => s.id))
})

test('the placeholder résumé that previously scored 100 fails multiple checks', () => {
  const draft = emptyDraft('Your Name')
  Object.assign(draft.contact, { phone: '0000000000', email: 'you@example.com' })
  draft.sections[0].entries = [entry('College', 'Degree', '2026')]
  draft.sections[2].entries = [entry('Project', 'Tools', '2025', ['This project has 10 things.'])]
  draft.sections[3].entries = [entry('Skills', 'One, Two, Three')]
  assert.ok(atsReadiness(draft).score < 50)
  for (const label of ['Name', 'Email', 'Phone', 'Three distinct skills', 'Action verbs',
    'Specific descriptions', 'Evidence of impact', 'Education', 'Experience or projects']) {
    assert.equal(rule(draft, label).score, 0, label)
  }
})

test('either projects or work can earn full credit, including with legacy education dates', () => {
  const draft = completeDraft()
  const original = structuredClone(draft)
  assert.equal(atsReadiness(draft).score, 100)
  assert.deepEqual(draft, original)
  const [, work, projects] = draft.sections
  work.visible = false
  assert.equal(atsReadiness(draft).score, 100)
  work.visible = true
  projects.visible = false
  draft.sections.reverse()
  assert.equal(atsReadiness(draft).score, 100)
})

test('hidden content and blank entries do not contribute or leak into suggestions', () => {
  const draft = completeDraft()
  for (const s of draft.sections) s.visible = false
  assert.equal(atsReadiness(draft).score, 10)
  const work = draft.sections[1]
  const before = atsReadiness(draft)
  work.entries = [entry('Secret role', '', '', ['Secret bullet'])]
  assert.deepEqual(atsReadiness(draft), before)
  assert.equal(rule(draft, 'Experience or projects').targets[0].id, work.id + '-visibility')
  work.visible = true
  work.entries = [entry(' ', '', '', ['   '])]
  assert.equal(atsReadiness(draft).score, 10)
  work.entries = []
  assert.equal(rule(draft, 'Experience or projects').targets[0].id, work.id + '-add')
})

test('partial credit and targets follow entries and individual bullets after reordering', () => {
  const draft = emptyDraft()
  const work = draft.sections[1]
  const second = entry('Mentor')
  work.entries = [entry('Intern', 'Lab', '2024', ['Built tools for 50 students']), second]
  assert.equal(rule(draft, 'Role or project dates').score, 1)
  assert.equal(rule(draft, 'Bullet coverage').targets[0].id, second.id + '-add-bullet')
  second.bullets.push(bullet('  '), bullet('Worked on training all new students'))
  draft.sections.reverse()
  assert.equal(rule(draft, 'Bullet coverage').score, 4)
  assert.equal(rule(draft, 'Action verbs').score, 3)
  assert.equal(rule(draft, 'Action verbs').targets[0].id, second.bullets[1].id + '-text')
  second.bullets[1].text = 'Trained all new students on workshop safety'
  assert.equal(rule(draft, 'Action verbs').score, 7)
})

test('links are optional and only visible entries are checked for example or malformed URLs', () => {
  const draft = completeDraft()
  draft.contact.links = [profile('GitHub', 'github.com/username'), profile('Site', 'site.dev')]
  const cert = draft.sections[4].entries[0]
  cert.title = 'Cloud'
  cert.url = 'https://cert.example.org/123'
  const urls = () => rule(draft, 'Link format and placeholders')
  assert.deepEqual(urls().targets.map(t => t.id), [draft.contact.links[0].id + '-url', cert.id + '-url'])
  draft.sections[4].visible = false
  assert.equal(urls().targets.length, 1)
  draft.contact.links[0].url = 'invalid'
  assert.equal(urls().score, 1)
  draft.contact.links[0].url = 'github.com/dev-user'
  assert.equal(atsReadiness(draft).score, 100)
})

test('impact is checked per bullet, excluding bare years and vague counts', () => {
  const draft = emptyDraft()
  const item = draft.sections[2].entries[0]
  item.bullets = [bullet('Built a dashboard with React in 2025'), bullet('Reduced errors by consolidating forms')]
  assert.equal(rule(draft, 'Evidence of impact').score, 3)
  item.bullets[0].text = 'Designed ' + 'a '.repeat(35) + 'report for 1000 users'
  assert.equal(rule(draft, 'Evidence of impact').score, 7)
  assert.equal(rule(draft, 'Concise bullets').score, 1)
})

test('skills require whole terms in visible work and ignore case and duplicates', () => {
  const draft = emptyDraft()
  draft.sections[3].entries = [entry('Tools', 'Java, C, c, JavaScript, C++, Node.js, SQL')]
  draft.sections[2].entries = [entry('Planner', 'JavaScript, C++, Node.js, PostgreSQL')]
  const match = () => rule(draft, 'Skills used in roles or projects')
  assert.equal(match().score, 4)
  assert.match(match().tip, /Java, C, SQL/)
  draft.sections[2].visible = false
  assert.equal(match().score, 0)
})

test('distinct skills and headings only earn credit once', () => {
  const draft = emptyDraft()
  draft.sections[3].entries = [entry('Tools', 'Git, Docker, git', '', ['Docker'])]
  assert.equal(rule(draft, 'Three distinct skills').score, 4)
  const extra = section(' skills ', 'custom', [entry('Presentation')])
  draft.sections.push(extra)
  assert.equal(rule(draft, 'Distinct section headings').targets[0].id, extra.id + '-name')
  extra.name = 'New section'
  assert.equal(rule(draft, 'Distinct section headings').score, 2)
  extra.name = 'Speaking'
  assert.equal(rule(draft, 'Distinct section headings').score, 4)
})

test('typos, repeated words and mixed tense lead to the relevant control', () => {
  const draft = completeDraft()
  draft.contact.title = 'Programmmer'
  const item = draft.sections[2].entries[0]
  item.bullets.push(bullet('Evaluate the the database reports for accuracy'))
  assert.equal(rule(draft, 'Common spelling issues').targets[0].id, 'contact-title')
  assert.equal(rule(draft, 'Capitalisation and repeated words').targets[0].id, item.bullets[1].id + '-text')
  assert.equal(rule(draft, 'Consistent verb tense').targets[0].id, item.bullets[1].id + '-text')
  item.dates = '2022 – Present'
  assert.equal(rule(draft, 'Consistent verb tense').score, 3)
  item.dates = '2022'
  item.bullets[1].text = 'Evaluated database reports for 12 clients'
  draft.contact.title = 'Programmer'
  assert.equal(atsReadiness(draft).score, 100)
})

test('checks repeated lines, overused openings and exact example wording', () => {
  const draft = sampleDraft()
  assert.equal(rule(draft, 'Template wording').score, 0)
  const work = draft.sections[1]
  draft.sections[2].visible = false
  work.entries = [entry('Researcher', 'Lab', '2024', [
    'Designed forms for 10 clients.', 'Designed forms for 10 clients!', 'Designed reports for 15 users.',
  ])]
  assert.equal(rule(draft, 'Distinct contributions').targets[0].id, work.entries[0].bullets[1].id + '-text')
  assert.equal(rule(draft, 'Varied openings').score, 0)
  assert.equal(rule(draft, 'Template wording').score, 3)
})

test('rejects reversed ranges within years and across years, accepts ongoing work', () => {
  const draft = completeDraft()
  const school = draft.sections[0].entries[0]
  Object.assign(school, { dates: '', startDate: 'Aug 2025', graduationDate: 'Jun 2025' })
  const job = draft.sections[1].entries[0]
  job.dates = '2026 - 2024'
  assert.deepEqual(rule(draft, 'Date ranges').targets.map(t => t.id), [school.id + '-graduation', job.id + '-dates'])
  school.startDate = '2021'
  job.dates = '2025 - Present'
  assert.equal(atsReadiness(draft).score, 100)
})
