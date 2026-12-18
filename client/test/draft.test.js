import test from 'node:test'
import assert from 'node:assert/strict'
import { duplicatePlatform, entry, profile, repeatedPlatforms, section, skillCategories, skillCategory } from '../../shared/draft.js'
import { addSkillCategory, moveSection, replace, remove, visibleSections, saveDraft, loadDraft, webLink, profilePrefixes, profileInput } from '../src/draft.js'
import { initialDraft, sampleDraft, savedGuestDraft } from '../src/sample.js'

function browser() {
  const data = new Map()
  return { localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    get length() { return data.size },
  } }
}

test('a guest draft can be copied even when only layout or hidden entries changed', () => {
  const store = browser()
  assert.equal(savedGuestDraft(store), null)
  const draft = initialDraft(store)
  draft.sections[1].visible = false
  draft.sections[1].entries[0].title = 'Private internship'
  assert.equal(visibleSections(draft).length, 0)
  saveDraft(draft, store)
  assert.deepEqual(savedGuestDraft(store), draft)
})

test('moving Projects above Experience preserves nested IDs and the original array', () => {
  const { sections } = sampleDraft()
  const projects = sections[2]
  const up = moveSection(sections, projects.id, -1)
  assert.deepEqual(up.map(s => s.name), ['Education', 'Projects', 'Experience', 'Skills', 'Certifications', 'Honours and Awards'])
  assert.equal(up[1], projects)
  assert.equal(sections[2], projects)
  assert.deepEqual(moveSection(up, projects.id, 1), sections)
})

test('boundary moves and unknown IDs leave order intact', () => {
  const { sections } = sampleDraft()
  assert.equal(moveSection(sections, sections[0].id, -1), sections)
  assert.equal(moveSection(sections, sections.at(-1).id, 1), sections)
  assert.equal(moveSection(sections, 'missing', 1), sections)
})

test('custom sections with identical names can be renamed, hidden, restored and removed independently', () => {
  const a = section('New section', 'custom', [entry('First')])
  const b = section('New section', 'custom', [entry('Second')])
  const renamed = replace([a, b], { ...a, name: 'Awards', visible: false })
  assert.deepEqual(visibleSections({ sections: renamed }), [b])
  const restored = replace(renamed, { ...renamed[0], visible: true })
  assert.equal(visibleSections({ sections: restored })[0].name, 'Awards')
  assert.deepEqual(remove(restored, a.id), [b])
})

test('one saved draft round-trips order, visibility, edits and IDs', () => {
  const store = browser()
  const draft = sampleDraft()
  assert.equal(loadDraft(store), null)
  assert.ok(saveDraft(draft, store))
  const projects = draft.sections[2]
  draft.sections = moveSection(draft.sections, projects.id, -1)
  projects.entries[0].bullets[0].text = 'Edited bullet'
  projects.name = 'Selected projects'
  draft.sections[2].visible = false
  assert.notDeepEqual(loadDraft(store), draft)
  assert.ok(saveDraft(draft, store))
  assert.equal(store.localStorage.length, 1)
  assert.deepEqual(loadDraft(store), draft)
  assert.deepEqual(visibleSections(loadDraft(store)).map(s => s.name),
    ['Education', 'Selected projects', 'Skills', 'Certifications', 'Honours and Awards'])
})

test('new drafts keep hints out of stored content and reveal only filled sections', () => {
  const store = browser()
  const draft = initialDraft(store)
  const { links, ...contact } = draft.contact
  assert.deepEqual(contact, { name: '', title: '', location: '', email: '', phone: '', showSocialIcons: true })
  assert.ok(links.every(link => link.url === ''))
  assert.equal(draft.sections.length, 6)
  assert.deepEqual(visibleSections(draft), [])
  draft.contact.name = 'Isha'
  draft.sections[2].entries[0].title = 'Campus map'
  saveDraft(draft, store)
  assert.deepEqual(initialDraft(store), draft)
  assert.deepEqual(visibleSections(draft).map(s => s.kind), ['projects'])
  draft.sections[2].entries[0].title = ''
  assert.deepEqual(visibleSections(draft), [])
})

test('experience locations round-trip without changing old organisation and position fields', () => {
  const store = browser()
  const draft = initialDraft(store)
  const experience = draft.sections[1]
  experience.entries[0].location = 'Pune, India'
  assert.deepEqual(visibleSections(draft), [experience])
  experience.entries.push(entry('Consultant', 'Partners, Inc. · Chennai', '2023 – 2025', ['Led workshops']))
  assert.ok(saveDraft(draft, store))
  assert.deepEqual(loadDraft(store), draft)
})

test('optional skill categories reuse blank rows and preserve custom entries, bullets and IDs', () => {
  const draft = initialDraft(browser())
  const skills = draft.sections[3]
  const blank = skills.entries[0]
  const custom = entry('Design', 'Figma', '', ['Created icons'])
  skills.entries.push(custom)
  for (const title of skillCategories) {
    skills.entries = addSkillCategory(skills.entries, title).entries
  }
  assert.equal(skills.entries[0].id, blank.id)
  assert.equal(blank.title, '')
  assert.equal(skills.entries.length, 5)
  assert.deepEqual(visibleSections(draft)[0].entries, [custom])
  skills.entries[0].detail = 'Python, Java'
  assert.deepEqual(visibleSections(draft)[0].entries, [skills.entries[0], custom])
  assert.equal(skillCategory(' tools/platforms '), 'Tools / Platforms')
})

test('retire the old auto-saved demo, preserve a typed name and keep edited drafts intact', () => {
  const store = browser()
  const draft = sampleDraft()
  saveDraft(draft, store)
  assert.deepEqual(visibleSections(initialDraft(store)), [])
  assert.equal(initialDraft(store).contact.name, '')
  draft.contact.name = 'Isha'
  draft.contact.phone = '+91 00000 00123'
  draft.contact.email = ''
  draft.contact.links[0].url = 'github.com/isha-example'
  saveDraft(draft, store)
  const updated = initialDraft(store)
  assert.equal(updated.contact.name, 'Isha')
  assert.equal(updated.contact.phone, draft.contact.phone)
  assert.equal(updated.contact.email, '')
  assert.equal(updated.contact.location, '')
  assert.deepEqual(updated.contact.links[0], draft.contact.links[0])
  assert.equal(updated.contact.links[1].url, '')
  assert.deepEqual(visibleSections(updated), [])
  draft.sections[1].entries[0].title = 'Research assistant'
  saveDraft(draft, store)
  assert.deepEqual(initialDraft(store), draft)
})

test('cleared certifications and awards stay empty after reload', () => {
  const store = browser()
  const draft = sampleDraft()
  for (const kind of ['certifications', 'awards']) {
    const section = draft.sections.find(item => item.kind === kind)
    assert.ok(section.entries[0].title)
    section.entries = [entry()]
  }
  saveDraft(draft, store)
  assert.deepEqual(loadDraft(store), draft)
  assert.equal(visibleSections(loadDraft(store)).length, 4)
})

test('profile prefixes and partially erased suggestions stay out of saved URLs', () => {
  const starters = {
    GitHub: 'https://github.com/',
    LinkedIn: 'https://linkedin.com/in/',
    HackerRank: 'https://hackerrank.com/profile/',
    LeetCode: 'https://leetcode.com/u/',
    Portfolio: 'https://',
  }
  assert.deepEqual(profilePrefixes, starters)
  for (const [label, prefix] of Object.entries(starters)) {
    for (const value of [prefix, prefix.slice(0, -1), prefix + prefix, '']) {
      assert.equal(profileInput(label, value).url, '')
    }
    const url = prefix + (label === 'Portfolio' ? 'isha.example.com' : 'isha-demo')
    assert.deepEqual(profileInput(label, url), { starter: '', url })
  }
})

test('pasting a complete social address replaces the prefilled prefix', () => {
  const url = 'https://www.linkedin.com/in/isha-demo'
  assert.equal(profileInput('LinkedIn', profilePrefixes.LinkedIn + url).url, url)
  assert.equal(profileInput('LinkedIn', profilePrefixes.LinkedIn + 'linkedin.com/in/isha-demo').url,
    'https://linkedin.com/in/isha-demo')
  assert.equal(profileInput('Portfolio', 'https://https://isha.example.com').url, 'https://isha.example.com')
})

test('custom profiles keep their names and cannot repeat a platform by name or host', () => {
  const store = browser()
  const draft = sampleDraft()
  const custom = profile('Behance', 'www.behance.net/isha')
  const links = draft.contact.links
  links.push(custom)
  assert.equal(duplicatePlatform(links, custom), false)
  assert.equal(duplicatePlatform(links, profile(' BeHance ')), true)
  assert.equal(duplicatePlatform(links, profile('Art', 'behance.net/other')), true)
  assert.equal(duplicatePlatform(links, profile('Network', 'https://in.linkedin.com/in/another')), true)
  assert.equal(duplicatePlatform(links, profile('Linked In')), true)
  assert.equal(duplicatePlatform(links, profile('Blog', 'notlinkedin.com')), false)
  assert.equal(repeatedPlatforms(links).size, 0)
  saveDraft(draft, store)
  assert.deepEqual(loadDraft(store).contact.links.at(-1), custom)
})

test('saved profile labels and complete HTTPS destinations stay paired', () => {
  const store = browser()
  const draft = sampleDraft()
  const urls = ['https://github.com/alex-example', 'https://linkedin.com/in/alex-example']
  draft.contact.links = draft.contact.links.slice(0, 2).map((link, i) => ({ ...link, url: urls[i] }))
  saveDraft(draft, store)
  const links = loadDraft(store).contact.links
  assert.deepEqual(links.map(link => [link.label, webLink(link.url)]), [['GitHub', urls[0]], ['LinkedIn', urls[1]]])
})

test('legacy drafts retain their links, section IDs and order across upgrades', () => {
  const store = browser()
  const draft = sampleDraft()
  delete draft.contact.links
  draft.contact.github = 'github.com/example'
  draft.contact.website = 'example.com'
  draft.sections = draft.sections.slice(0, 4).reverse()
  saveDraft(draft, store)
  const upgraded = loadDraft(store)
  assert.deepEqual(upgraded.contact.links.map(link => link.url), ['github.com/example', 'example.com'])
  assert.deepEqual(upgraded.sections.slice(0, 4), draft.sections)
  assert.deepEqual(upgraded.sections.slice(4).map(s => s.kind), ['certifications', 'awards'])
  assert.deepEqual(visibleSections(upgraded), draft.sections)
  upgraded.sections[4].entries[0].url = 'example.com/credential'
  upgraded.sections[5].entries[0].title = 'Prize'
  upgraded.sections[5].visible = false
  saveDraft(upgraded, store)
  assert.deepEqual(loadDraft(store), upgraded)
  assert.equal(visibleSections(loadDraft(store)).at(-1).kind, 'certifications')
})

test('profile and credential links accept web addresses only', () => {
  assert.equal(webLink(' example.com/me '), 'https://example.com/me')
  assert.equal(webLink('http://example.com/me'), 'http://example.com/me')
  for (const invalid of ['', 'bad link', 'javascript:alert(1)', 'file:///test.com']) {
    assert.equal(webLink(invalid), null)
  }
})

test('invalid storage and blocked access do not crash the editor', () => {
  for (const value of ['bad JSON', '{}', '{"sections":[null]}']) {
    assert.equal(loadDraft({ localStorage: { getItem: () => value } }), null)
  }
  const blocked = { get localStorage() { throw Error('blocked') } }
  assert.equal(loadDraft(blocked), null)
  assert.equal(saveDraft(sampleDraft(), blocked), false)
})
