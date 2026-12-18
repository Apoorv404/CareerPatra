import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyDraft, entry, section } from '../../shared/draft.js'
import { reviewSections, reviewBullets, applySuggestion } from '../../shared/review.js'

test('review omits blank skill presets and filters job locations for contact details', () => {
  const draft = emptyDraft()
  const job = draft.sections[1].entries[0]
  job.title = 'Developer'
  job.location = 'Pune'
  draft.sections[3].entries = [entry('Databases'), entry('Tools / Platforms', 'Git')]
  assert.deepEqual(reviewSections(draft), [
    { name: 'Experience', entries: [{ title: 'Developer', location: 'Pune', bullets: [] }] },
    { name: 'Skills', entries: [{ title: 'Tools / Platforms', detail: 'Git', bullets: [] }] },
  ])
  draft.contact.location = job.location
  assert.equal(reviewSections(draft)[0].entries[0].location, undefined)
})

test('only visible, contact-free fields leave the draft', () => {
  const draft = emptyDraft('Isha Patil')
  draft.contact.location = 'Pune'
  const work = entry('Developer', 'Org', '2020 - 2024', [
    'Maintained a Node.js API', '  ', 'Based in Pune', 'By ISHA  PATIL',
    'Call +91 (98765) 43210', 'Mail isha@example.org', 'User @isha', 'https://example.com',
    'View github.com/isha', 'me [at] mail [dot] com', 'me(at)example(dot)com',
    'Call ９８７６５４３２１０', 'Profile ＠isha',
  ])
  work.bullets.push({ id: 'private@example.org', text: 'Built a dashboard' })
  draft.sections = [section('Work', 'custom', [work]),
    { ...section('Hidden', 'projects', [entry('', '', '', ['Private text'])]), visible: false }]
  work.url = 'https://example.org'
  assert.deepEqual(reviewSections(draft), [{ name: 'Work', entries: [
    { title: 'Developer', detail: 'Org', dates: '2020 - 2024', bullets: [work.bullets[0]] },
  ] }])
})

test('review includes education, skills and all bullets in visible order, even beyond eight', () => {
  const draft = emptyDraft('Test User')
  const school = { ...entry('College', 'B.Tech'), startDate: '2021', graduationDate: '2025',
    fieldOfStudy: 'Engineering', location: 'Mumbai', scoreType: 'CGPA', score: '9.1' }
  const work = entry('Research', 'Test User', '', Array.from({ length: 12 }, (_, i) => 'Task ' + i))
  draft.sections = [section('Education', 'education', [school]),
    section('Skills', 'skills', [entry('Tools', 'Git, Python', 'Invisible')]),
    section('Work', 'experience', [work]), section('me@example.org', 'custom', [entry('Team', 'test@example.org')])]
  const sections = reviewSections(draft)
  assert.deepEqual(sections[0].entries[0], { title: 'College', detail: 'B.Tech', dates: '2021 – 2025',
    fieldOfStudy: 'Engineering', location: 'Mumbai', score: 'CGPA 9.1', bullets: [] })
  assert.deepEqual(sections[1].entries[0], { title: 'Tools', detail: 'Git, Python', bullets: [] })
  assert.equal(sections[2].entries[0].detail, undefined)
  assert.deepEqual(sections[3], { name: '', entries: [{ title: 'Team', bullets: [] }] })
  assert.deepEqual(reviewBullets(sections), work.bullets)
})

test('approval changes only the matching unchanged visible bullet and preserves IDs', () => {
  const draft = emptyDraft()
  const point = draft.sections[1].entries[0].bullets[0]
  point.text = 'Worked on tests'
  const snapshot = structuredClone(draft)
  const original = { ...point }
  const updated = applySuggestion(draft, original, 'Wrote tests')
  assert.deepEqual(draft, snapshot)
  snapshot.sections[1].entries[0].bullets[0].text = 'Wrote tests'
  assert.deepEqual(updated, snapshot)
  assert.equal(applySuggestion(updated, original, 'Stale'), updated)
  assert.equal(applySuggestion(draft, original, null), draft)
  draft.sections[1].visible = false
  assert.equal(applySuggestion(draft, original, 'Hidden'), draft)
  draft.sections[2].entries[0].bullets.push({ ...point })
  assert.deepEqual(reviewSections(draft), [])
})
