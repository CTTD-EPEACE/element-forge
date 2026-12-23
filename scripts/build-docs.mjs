#!/usr/bin/env node
/**
 * Builds the static documentation site into dist/docs from docs/*.md.
 *
 * Usage: node scripts/build-docs.mjs
 *
 * A deliberately small Markdown renderer (headings, lists, tables, fenced code,
 * blockquotes, inline code / bold / links) is enough for the project docs and
 * keeps the build dependency-free.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const docsDir = path.join(root, 'docs')
const outDir = path.join(root, 'dist', 'docs')

/** [markdown file, nav title] in display order. */
const PAGES = [
  ['index.md', 'Overview'],
  ['USAGE.md', 'Usage'],
  ['METRICS.md', 'Metric glossary'],
  ['INTERPRETATION.md', 'Reading the results'],
  ['METHODOLOGY.md', 'Methodology'],
  ['CHEMISTRY_MODEL.md', 'Chemistry model'],
  ['DATA_MODEL.md', 'Data model'],
  ['FAQ.md', 'FAQ & limitations'],
  ['ARCHITECTURE.md', 'Architecture'],
  ['ACCESSIBILITY.md', 'Accessibility'],
  ['BENCHMARKS.md', 'Benchmarks'],
  ['RELEASING.md', 'Releasing'],
  ['TRADEMARK.md', 'Name & trademark'],
  ['DEPENDENCIES.md', 'Dependency licenses'],
  ['SCAMSHIELD.md', 'ScamShield-AI integration'],
  ['COMMERCIAL_MODEL.md', 'Commercial model'],
  ['PRIVACY.md', 'Privacy'],
  ['TERMS.md', 'Terms of use'],
  ['CREDITS.md', 'Credits'],
]

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')

const outputName = (file) => file.replace(/\.md$/, '.html')

function inline(text) {
  let out = escapeHtml(text)
  out = out.replace(/`([^`]+)`/g, (_match, code) => `<code>${code}</code>`)
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_match, label, href) => `<a href="${href.replace(/\.md(#[^)]*)?$/, '.html$1')}">${label}</a>`,
  )
  return out
}

const cells = (line) =>
  line
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())

function renderMarkdown(markdown) {
  const lines = markdown.split(/\r?\n/)
  const out = []
  let paragraph = []
  let list = null
  let code = null
  let table = []

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    out.push(`<p>${inline(paragraph.join(' '))}</p>`)
    paragraph = []
  }
  const flushList = () => {
    if (list === null) return
    out.push(`</${list}>`)
    list = null
  }
  const flushTable = () => {
    if (table.length >= 2) {
      const rows = table.map(cells)
      const header = rows[0]
      const body = rows.slice(2)
      out.push(
        `<table><thead><tr>${header.map((cell) => `<th>${inline(cell)}</th>`).join('')}</tr></thead><tbody>` +
          body
            .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`)
            .join('') +
          '</tbody></table>',
      )
    }
    table = []
  }
  const flushAll = () => {
    flushParagraph()
    flushList()
    flushTable()
  }

  for (const line of lines) {
    if (code !== null) {
      if (line.trimStart().startsWith('```')) {
        out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
        code = null
      } else {
        code.push(line)
      }
      continue
    }

    if (line.trimStart().startsWith('```')) {
      flushAll()
      code = []
      continue
    }

    if (/^\s*\|/.test(line)) {
      flushParagraph()
      flushList()
      table.push(line.trim())
      continue
    }
    flushTable()

    if (line.trim() === '') {
      flushParagraph()
      flushList()
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      flushAll()
      const level = heading[1].length
      out.push(
        `<h${level} id="${slugify(heading[2])}">${inline(heading[2])}</h${level}>`,
      )
      continue
    }

    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      flushAll()
      out.push('<hr />')
      continue
    }

    if (/^\s*>/.test(line)) {
      flushParagraph()
      flushList()
      out.push(`<blockquote>${inline(line.replace(/^\s*>\s?/, ''))}</blockquote>`)
      continue
    }

    const bullet = line.match(/^\s*[-*]\s+(.*)$/)
    const numbered = line.match(/^\s*\d+\.\s+(.*)$/)
    if (bullet || numbered) {
      flushParagraph()
      const type = bullet ? 'ul' : 'ol'
      if (list !== type) {
        flushList()
        out.push(`<${type}>`)
        list = type
      }
      out.push(`<li>${inline((bullet ?? numbered)[1])}</li>`)
      continue
    }

    if (list !== null) {
      // Lazy continuation of the previous list item (a wrapped line).
      out[out.length - 1] = out[out.length - 1].replace(
        /<\/li>$/,
        ` ${inline(line.trim())}</li>`,
      )
      continue
    }

    paragraph.push(line.trim())
  }

  flushAll()
  if (code !== null && code.length > 0) {
    out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
  }
  return out.join('\n')
}

function page(title, currentFile, body) {
  const nav = PAGES.filter(([file]) => file !== 'index.md' || true)
    .map(([file, label]) => {
      const current = file === currentFile
      return `<li><a href="./${outputName(file)}"${current ? ' aria-current="page"' : ''}>${label}</a></li>`
    })
    .join('\n')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)} - Element Forge docs</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #f1f5f9; color: #0f172a; font-family: ui-sans-serif, system-ui, sans-serif; line-height: 1.55; }
  .top { display: flex; align-items: baseline; gap: 10px; padding: 12px 18px; background: #fff; border-bottom: 1px solid #e2e8f0; }
  .top a { color: inherit; font-weight: 700; text-decoration: none; }
  .top span { color: #64748b; font-size: 12px; }
  .top .back { margin-left: auto; align-self: center; padding: 3px 10px; border: 1px solid #bae6fd; border-radius: 999px; background: #f0f9ff; color: #0369a1; font-size: 12px; font-weight: 500; }
  .top .back:hover { border-color: #38bdf8; background: #e0f2fe; }
  .layout { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 24px; max-width: 1100px; margin: 0 auto; padding: 20px 18px 48px; }
  nav[aria-label="Documentation"] ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
  nav[aria-label="Documentation"] a { display: block; padding: 4px 8px; border-radius: 7px; color: #334155; text-decoration: none; font-size: 13px; }
  nav[aria-label="Documentation"] a:hover { background: #e2e8f0; }
  nav[aria-label="Documentation"] a[aria-current="page"] { background: #e0f2fe; color: #075985; font-weight: 600; }
  main { min-width: 0; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px 26px; }
  h1 { font-size: 26px; margin: 0 0 12px; }
  h2 { font-size: 20px; margin: 26px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #e2e8f0; }
  h3 { font-size: 16px; margin: 20px 0 6px; }
  a { color: #0369a1; }
  code { background: #f1f5f9; padding: 1px 4px; border-radius: 4px; font-size: 0.9em; }
  pre { background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 8px; overflow-x: auto; }
  pre code { background: none; color: inherit; padding: 0; }
  table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 13px; }
  th, td { border: 1px solid #e2e8f0; padding: 5px 8px; text-align: left; vertical-align: top; }
  th { background: #f8fafc; }
  blockquote { margin: 10px 0; padding: 6px 12px; border-left: 3px solid #38bdf8; background: #f0f9ff; color: #334155; }
  footer { color: #64748b; font-size: 12px; padding: 18px; border-top: 1px solid #e2e8f0; background: #fff; }
  footer nav ul { list-style: none; margin: 0 0 8px; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 16px; }
  footer a { color: #0369a1; text-decoration: none; }
  footer a:hover { text-decoration: underline; }
  .foot-row { display: flex; flex-direction: column; gap: 2px; align-items: center; text-align: center; }
  @media (min-width: 640px) { .foot-row { flex-direction: row; justify-content: space-between; text-align: left; } }
  @media (max-width: 760px) { .layout { grid-template-columns: 1fr; } }
  @media print { .layout { display: block; } nav[aria-label="Documentation"], .top { display: none; } main { border: none; } }
</style>
</head>
<body>
<div class="top"><a href="../">Element Forge</a><span>documentation</span><a class="back" href="../">← Back to App</a></div>
<div class="layout">
<nav aria-label="Documentation">
<ul>
${nav}
</ul>
</nav>
<main>
${body}
</main>
</div>
<footer>
<nav aria-label="Our applications">
<ul>
<li><a href="../">Element Forge</a></li>
<li><a href="./index.html">Docs</a></li>
<li><a href="./PRIVACY.html">Privacy</a></li>
<li><a href="./TERMS.html">Terms</a></li>
<li><a href="./CREDITS.html">Credits</a></li>
<li><a href="https://www.epeace.in" target="_blank" rel="noopener">EPEACE</a></li>
<li><a href="https://www.cttdepeace.com" target="_blank" rel="noopener">Cutting Edge</a></li>
<li><a href="https://games.cttdepeace.com" target="_blank" rel="noopener">Games</a></li>
<li><a href="https://apply.epeace.in" target="_blank" rel="noopener">Jobs</a></li>
<li><a href="https://scamshield.epeace.in/app" target="_blank" rel="noopener">ScamShield-AI</a></li>
<li><a href="https://air.cegcorp.org" target="_blank" rel="noopener">Air Advisory</a></li>
</ul>
</nav>
<div class="foot-row">
<span>© 2026 CTTD EPEACE PRIVATE LIMITED. All rights reserved.</span>
<span>Powered by <a href="https://www.cttdepeace.com" target="_blank" rel="noopener">CTTD EPEACE PRIVATE LIMITED</a></span>
</div>
</footer>
</body>
</html>
`
}

await mkdir(outDir, { recursive: true })

let built = 0
for (const [file, label] of PAGES) {
  const sourcePath = path.join(docsDir, file)
  let markdown
  try {
    markdown = await readFile(sourcePath, 'utf8')
  } catch {
    console.warn(`Skipping ${file}: not found`)
    continue
  }
  await writeFile(path.join(outDir, outputName(file)), page(label, file, renderMarkdown(markdown)))
  built++
}

console.log(`Wrote ${built} documentation pages to ${path.relative(root, outDir)}`)
