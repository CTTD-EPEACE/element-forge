#!/usr/bin/env node
/**
 * Screenshot the app at a given viewport using the installed Chrome.
 *
 * Usage:
 *   node scripts/screenshot.mjs [url] [width] [height] [output]
 *
 * Defaults: local docker dev (port 16871), 390x844 (mobile), D:/dev/Temp/opencode/element-forge.png
 * Set CHROME_PATH to override the browser executable.
 * Set ELEMENT_FORGE_URL to override the target URL (e.g. a deployed preview).
 */
import { chromium } from 'playwright-core'

const url =
  process.argv[2] ??
  process.env.ELEMENT_FORGE_URL ??
  'http://127.0.0.1:16871/'
const width = Number(process.argv[3] ?? 390)
const height = Number(process.argv[4] ?? 844)
const output = process.argv[5] ?? 'D:/dev/Temp/opencode/element-forge.png'
const executablePath =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const browser = await chromium.launch({ executablePath, headless: true })
const page = await browser.newPage({
  viewport: { width, height },
  deviceScaleFactor: 2,
})

await page.goto(url, { waitUntil: 'networkidle' })
await page.screenshot({ path: output, fullPage: true })
await browser.close()

console.log(`Wrote ${output} (${width}x${height})`)
