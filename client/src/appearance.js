import { defaultFont, fonts } from '../../shared/fonts.js'

const key = 'careerpatra.appearance.v1'

export function loadAppearance(browser = window) {
  const defaultTheme = browser.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  try {
    const saved = JSON.parse(browser.localStorage.getItem(key))
    return {
      theme: ['light', 'dark'].includes(saved?.theme) ? saved.theme : defaultTheme,
      font: Object.hasOwn(fonts, saved?.font) ? saved.font : defaultFont,
    }
  } catch {
    return { theme: defaultTheme, font: defaultFont }
  }
}

export function saveAppearance({ theme, font }, browser = window) {
  try {
    browser.localStorage.setItem(key, JSON.stringify({ theme, font }))
    return true
  } catch {
    return false
  }
}
