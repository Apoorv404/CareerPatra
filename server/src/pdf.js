import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const dist = resolve(import.meta.dirname, '../../client/dist')
const origin = 'https://print.invalid'

export function createPdfQueue(render, concurrency = 2) {
  let active = 0
  const waiting = new Set()

  return async function enqueue(resume, signal) {
    signal.throwIfAborted()
    if (active < concurrency) {
      active++
    } else {
      await new Promise((resolve, reject) => {
        function cancel() {
          waiting.delete(start)
          reject(signal.reason)
        }
        function start() {
          waiting.delete(start)
          signal.removeEventListener('abort', cancel)
          resolve()
        }
        waiting.add(start)
        signal.addEventListener('abort', cancel, { once: true })
      })
    }

    try {
      signal.throwIfAborted()
      return await render(resume, signal)
    } finally {
      // Hand the occupied slot directly to the oldest waiting request.
      const next = waiting.values().next().value
      if (next) next()
      else active--
    }
  }
}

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

export async function renderPdf(resume, signal) {
  let browser
  let timer
  const close = () => browser?.close().catch(() => {})
  try {
    const executablePath = process.env.INKMYCV_CHROME_PATH ?? process.env.CAREERPATRA_CHROME_PATH
    const chrome = executablePath ? { executablePath } : { channel: 'chrome' }
    browser = await chromium.launch({ ...chrome, chromiumSandbox: true, timeout: 10000 })
    signal.throwIfAborted()
    signal.addEventListener('abort', close, { once: true })
    timer = setTimeout(close, 15000)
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
    signal.removeEventListener('abort', close)
    await close()
  }
}
