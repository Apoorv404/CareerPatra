import { webLink } from './draft.js'
import { educationDates } from './education.js'
import { examples } from './examples.js'
import { sampleDraft } from './sample.js'

export const normalize = text => text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
const filler = /^(?:your (?:full )?name|full name|first(?:name)? last(?:name)?|your (?:title|company|school)|job title|project(?: name)?|company(?: name)?|college|university|degree|institution|organisation|organization|tools|technologies|skills?|one|two|three|n\/a|tbd|test|x{2,}|new section|untitled(?: section)?)$/i
export const meaningful = text => /\p{L}/u.test(text) && !filler.test(normalize(text)) && !/\blorem ipsum\b/i.test(text)
const exampleDomain = /(?:^|\.)example\.(?:org|net|com)\.?$|(?:^|\.)(?:localhost|invalid|example|test)\.?$/i

export function validEmail(value) {
  const email = value.trim()
  return /^[^\s@]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(email) && !exampleDomain.test(email.split('@')[1])
}

export function validPhone(value) {
  const digits = value.replace(/\D/g, '')
  return /^\+?[\d\s().-]+$/.test(value.trim()) && /^\d{7,15}$/.test(digits) &&
    !/(\d)\1{6,}$/.test(digits) && !/1234567890$/.test(digits)
}

// Only check the supplied text. Never contact profile or credential sites.
export function validLink(value) {
  const href = webLink(value)
  if (!href) return false
  const { hostname, pathname } = new URL(href)
  return !exampleDomain.test(hostname) && hostname.split('.').every(Boolean) &&
    !/\/(?:your[-_]?name|username|your[-_]?username|placeholder)(?:\/|$)/i.test(pathname)
}

const verbs = new Set(('achieve add administer advise analyse analyze architect assess audit automate build coach ' +
  'collaborate collect communicate compare complete conduct configure coordinate create cut decrease deliver deploy ' +
  'design develop direct document drive edit eliminate enable engineer establish evaluate execute expand facilitate ' +
  'generate grow guide handle identify implement improve increase integrate introduce launch lead maintain manage map ' +
  'measure mentor migrate model monitor negotiate operate optimise optimize organise organize oversee own partner ' +
  'perform pilot plan prepare present process produce provide publish raise reduce refactor release report research ' +
  'resolve review run save scale serve ship simplify solve streamline support teach test train translate troubleshoot ' +
  'validate win write').split(' '))
const irregular = new Set('built cut drove grew held led made oversaw ran sold taught took won wrote'.split(' '))
const weakOpening = /^(?:worked on|helped with|involved in|tasked with|responsible for|assisted with|used to)\b/
const outcome = /\b(?:reduced|increased|improved|saved|eliminated|accelerated|enabled|shortened|prevented|boosted|simplified|cut|grew|reducing|increasing|improving|saving|enabling)\b/i
const scale = /\b(?!(?:19|20)\d{2}\s)\d+(?:[.,]\d+)?\s*(?:%|\+|x\b|(?:ms|seconds?|minutes?|hours?|days?|users?|clients?|customers?|students?|engineers?|people|teams?|tests?|requests?|transactions?|records?|merchants?|projects?|reports?|services?|sites?|routes?|queries|participants?)\b|(?:[\w-]+ ){1,2}(?:users|tests|queries|records|merchants|customers)\b)/i
const generic = /\b(?:various (?:tasks|things)|multiple tasks|some things|stuff|etc|things|lorem ipsum)\b/i

function fingerprint(text) {
  return normalize(text).replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim()
}

let sampleLines
export function describeBullet(text) {
  // Compare whole lines only. Sharing a technology or a metric is not a match.
  sampleLines ??= new Set([
    ...Object.values(examples).map(example => example.bullet),
    ...sampleDraft().sections.flatMap(s => s.entries.flatMap(item => item.bullets.map(b => b.text))),
  ].map(fingerprint))
  const key = fingerprint(text)
  const words = key.split(' ')
  const first = words[0]
  const past = !weakOpening.test(key) && (irregular.has(first) || /^[a-z]{3,}ed$/.test(first))
  const present = verbs.has(first) && !irregular.has(first)
  return {
    key, first, past, present, action: present || past,
    concise: Boolean(key) && words.length <= 35,
    descriptive: words.length >= 5 && new Set(words).size >= 5 && !generic.test(text),
    impact: !generic.test(text) && (scale.test(text) || (outcome.test(text) && words.length >= 4)),
    sample: sampleLines.has(key) || /\b(?:lorem ipsum|insert (?:your|here)|tbd|xxx+)\b/i.test(text),
  }
}

const corrections = new Map(Object.entries({
  programer: 'programmer', developper: 'developer', developement: 'development', managment: 'management',
  experiance: 'experience', acheived: 'achieved', recieve: 'receive', sucessfully: 'successfully',
  responisble: 'responsible', enginner: 'engineer', perfomance: 'performance', intership: 'internship',
}))

// Conservative hints for English prose. Avoid treating unfamiliar names and tools as errors.
export function spellingIssue(text) {
  for (const word of text.match(/[A-Za-z]{4,}/g) ?? []) {
    const correction = corrections.get(word.toLowerCase())
    if (correction) return 'Check “' + word + '”. Did you mean “' + correction + '”?'
    if (/([a-z])\1\1/i.test(word)) return 'Check “' + word + '” for a repeated letter.'
  }
  return ''
}

export function skillCoverage(skills, work) {
  const listed = new Map()
  for (const { item } of skills) {
    for (const line of [item.detail, ...item.bullets.map(b => b.text)]) {
      for (const part of line.split(/[,;|•\n]/)) {
        const key = normalize(part)
        if (meaningful(part) && !listed.has(key)) listed.set(key, part.trim())
      }
    }
  }
  // Match whole terms so JavaScript cannot substantiate Java and C++ cannot substantiate C.
  const tokens = text => normalize(text).match(/\.?[\p{L}\p{N}]+(?:\.[\p{L}\p{N}]+)*[+#]*/gu) ?? []
  const index = new Map()
  for (const { item } of work) {
    for (const text of [item.title, item.detail, ...item.bullets.map(b => b.text)]) {
      const line = tokens(text)
      line.forEach((term, i) => {
        if (!index.has(term)) index.set(term, [])
        index.get(term).push({ line, i })
      })
    }
  }
  const missing = []
  for (const [key, label] of listed) {
    const terms = tokens(key)
    if (!index.get(terms[0])?.some(({ line, i }) => terms.every((term, j) => term === line[i + j]))) {
      missing.push(label)
    }
  }
  return { count: listed.size, missing }
}

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const ongoing = /\b(?:present|current|now|ongoing)\b/i
export function timeline({ section, item }) {
  const education = section.kind === 'education'
  const { startDate, graduationDate } = educationDates(item)
  const text = education ? startDate + ' ' + graduationDate : item.dates
  const dates = [...text.matchAll(/\b(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+|(0?[1-9]|1[0-2])\/)?((?:19|20)\d{2})\b/gi)]
    .map(([, name, number, year]) => ({ year: Number(year), month: Number(number) || months.indexOf(name?.toLowerCase()) + 1 }))
  const first = dates[0]
  const last = dates.at(-1)
  const reversed = dates.length > 1 && (first.year > last.year ||
    (first.year === last.year && first.month && last.month && first.month > last.month))
  return {
    dated: education ? /\b(?:19|20)\d{2}\b/.test(graduationDate) : Boolean(first),
    reversed: Boolean(reversed), current: ongoing.test(text),
  }
}
