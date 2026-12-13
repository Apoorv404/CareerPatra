import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const dist = resolve(import.meta.dirname, '../../client/dist')
const origin = 'https://print.invalid'
let active = 0

// Resolve only the built template, scripts, styles and fonts. Never fetch a résumé URL.
async function localAsset(route) {
  const url = new URL(route.request().url())
  const asset = /^\/assets\/[a-zA-Z0-9_.-]+\.(js|css|woff2)$/.test(url.pathname)
  if (url.origin !== origin || !(asset || url.pathname === '/pdf.html')) {
    return route.abort()
  }
  try {
    await route.fulfill({ path: resolve(dist, url.pathname.slice(1)) })
  } catch {
    await route.abort().catch(() => {})
  }
}

export async function renderPdf(resume) {
  if (active >= 2) throw new Error('PDF renderer is busy')
  active++
  let browser
  let timer
  try {
    const executablePath = process.env.CAREERPATRA_CHROME_PATH
    const chrome = executablePath ? { executablePath } : { channel: 'chrome' }
    browser = await chromium.launch({ ...chrome, chromiumSandbox: true, timeout: 10000 })
    timer = setTimeout(() => browser.close().catch(() => {}), 15000)
    const page = await browser.newPage({ serviceWorkers: 'block' })
    await page.route('**/*', localAsset)
    await page.emulateMedia({ media: 'print' })
    await page.goto(origin + '/pdf.html')
    await page.evaluate(data => window.renderResume(data), resume)
    return await page.pdf({
      format: 'A4', preferCSSPageSize: true, displayHeaderFooter: false, printBackground: true,
    })
  } finally {
    clearTimeout(timer)
    await browser?.close().catch(() => {})
    active--
  }
}
