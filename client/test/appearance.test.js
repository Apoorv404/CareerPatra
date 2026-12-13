import test from 'node:test'
import assert from 'node:assert/strict'
import { fonts } from '../../shared/fonts.js'
import { loadAppearance, saveAppearance } from '../src/appearance.js'
import { emptyDraft } from '../../shared/draft.js'
import { loadDraft, saveDraft } from '../src/draft.js'

function browser(dark = false) {
  const data = new Map()
  return {
    matchMedia: () => ({ matches: dark }),
    localStorage: {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  }
}

test('first visit follows the device theme and keeps the original résumé layout', () => {
  assert.deepEqual(loadAppearance(browser()), { theme: 'light', font: 'Classic' })
  assert.deepEqual(loadAppearance(browser(true)), { theme: 'dark', font: 'Classic' })
})

test('theme and font choices persist independently of résumé data', () => {
  const store = browser(true)
  const draft = emptyDraft('Asha')
  saveDraft(draft, store)
  for (const font of Object.keys(fonts)) {
    const choice = { theme: 'light', font }
    assert.equal(saveAppearance(choice, store), true)
    assert.deepEqual(loadAppearance(store), choice)
    assert.deepEqual(loadDraft(store), draft)
  }
})

test('unsupported values, corrupt JSON and blocked storage fall back safely', () => {
  const store = browser()
  saveAppearance({ theme: 'dark', font: 'unknown' }, store)
  assert.deepEqual(loadAppearance(store), { theme: 'dark', font: 'Classic' })
  saveAppearance({ theme: 'unknown', font: 'Lora' }, store)
  assert.deepEqual(loadAppearance(store), { theme: 'light', font: 'Lora' })
  store.localStorage.getItem = () => '{'
  assert.equal(loadAppearance(store).font, 'Classic')
  const blocked = { get localStorage() { throw Error('blocked') } }
  assert.equal(saveAppearance({ theme: 'dark', font: 'Inter' }, blocked), false)
  assert.equal(loadAppearance(blocked).theme, 'light')
})
