import test from 'node:test'
import assert from 'node:assert/strict'
import { entry, section } from '../../shared/draft.js'
import { visibleSections, loadDraft, saveDraft } from '../src/draft.js'
import { educationDates, formatScore, scoreValue } from '../src/education.js'
import { sampleDraft } from '../src/sample.js'

test('percentage adds one suffix, preserves trailing zeros and leaves other scores unchanged', () => {
  const score = scoreValue(' 93.60% ')
  assert.equal(score, '93.60')
  assert.equal(formatScore({ scoreType: 'Percentage', score }), 'Percentage: 93.60%')
  assert.equal(formatScore({ scoreType: 'Percentage', score: '0%' }), 'Percentage: 0%')
  assert.equal(formatScore({ scoreType: 'CGPA', score: '8.25' }), 'CGPA: 8.25')
  assert.equal(formatScore({ scoreType: 'GPA', score: '3.8/4.0' }), 'GPA: 3.8/4.0')
  assert.equal(formatScore({ scoreType: 'Percentage', score: ' ' }), '')
})

test('legacy education date ranges split for editing without losing free-form dates', () => {
  const old = entry('Example University', 'BSc', 'Aug 2022 – May 2026')
  assert.deepEqual(educationDates(old), { startDate: 'Aug 2022', graduationDate: 'May 2026' })
  assert.equal(educationDates({ dates: 'Expected 2027' }).graduationDate, 'Expected 2027')
  assert.equal(formatScore(old), '')
})

test('education fields survive reload, and a score type alone does not create a visible record', () => {
  const draft = sampleDraft()
  const blank = { ...entry(), scoreType: 'Percentage' }
  const scored = { ...blank, score: '81.30' }
  const education = section('School', 'education', [blank])
  draft.sections.push(education)
  assert.ok(!visibleSections(draft).some(s => s.id === education.id))
  education.entries = [scored]
  let data
  const storage = { localStorage: { setItem: (_, value) => { data = value }, getItem: () => data } }
  saveDraft(draft, storage)
  const loaded = loadDraft(storage)
  assert.deepEqual(loaded, draft)
  assert.deepEqual(visibleSections(loaded).at(-1).entries, [scored])
})
