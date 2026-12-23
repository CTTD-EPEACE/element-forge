/**
 * Dependency license audit (EF-53).
 *
 * Reads package-lock.json and writes docs/DEPENDENCIES.md: every installed
 * package grouped by license, plus the ones that need a manual look.
 *
 * Usage: node scripts/license-audit.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const lock = JSON.parse(await readFile(path.join(root, 'package-lock.json'), 'utf8'))

/** Permissive licenses that need no further review for distribution. */
const PERMISSIVE = /^(MIT|ISC|BSD-2-Clause|BSD-3-Clause|0BSD|Apache-2\.0|Unlicense|CC0-1\.0|BlueOak-1\.0\.0)$/

/** Best-effort license detection from a package's LICENSE file. */
async function licenseFromFile(name) {
  for (const file of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'COPYING']) {
    try {
      const text = await readFile(path.join(root, 'node_modules', name, file), 'utf8')
      const head = text.slice(0, 400)
      if (/MIT License|Permission is hereby granted, free of charge/i.test(head)) return 'MIT'
      if (/Apache License/i.test(head)) return 'Apache-2.0'
      if (/BSD 3-Clause|Redistribution and use in source and binary forms/i.test(head)) return 'BSD-3-Clause'
      if (/ISC License/i.test(head)) return 'ISC'
      return `see ${file}`
    } catch {
      // Try the next candidate file.
    }
  }
  return null
}

const byLicense = new Map()
const needsReview = []
const unknown = []
const seen = new Set()

for (const [key, meta] of Object.entries(lock.packages ?? {})) {
  if (!key.startsWith('node_modules/')) continue
  const name = key.replace(/^node_modules\//, '')
  if (seen.has(name)) continue
  seen.add(name)

  const raw = meta.license
  const license = (typeof raw === 'string' ? raw : (raw?.type ?? null)) ?? (await licenseFromFile(name))
  if (!license) {
    unknown.push(name)
    continue
  }
  if (!byLicense.has(license)) byLicense.set(license, [])
  byLicense.get(license).push(name)
  if (!PERMISSIVE.test(license) && license !== 'MPL-2.0') needsReview.push(`${name} (${license})`)
}

const rows = [...byLicense.entries()]
  .sort((a, b) => b[1].length - a[1].length)
  .map(([license, names]) => `| ${license} | ${names.length} | ${names.sort().join(', ')} |`)

const lines = [
  '# Dependency license audit',
  '',
  `Generated from \`package-lock.json\` by \`node scripts/license-audit.mjs\`.`,
  '',
  `**${seen.size} packages** in the dependency tree.`,
  '',
  '| License | Packages | Names |',
  '| --- | ---: | --- |',
  ...rows,
  '',
  '## Review',
  '',
  needsReview.length === 0
    ? '- Every dependency is under a permissive license (MIT / ISC / BSD / Apache-2.0 / MPL-2.0 or equivalent). MPL-2.0 is file-level copyleft: it is compatible with distributing Element Forge as long as the MPL-covered files stay under MPL-2.0 with their notices intact.'
    : `- **Needs review:** ${needsReview.join(', ')}`,
  unknown.length === 0
    ? '- No package has an unknown license.'
    : `- **Unknown license:** ${unknown.sort().join(', ')}`,
  '',
  'Dev-only dependencies (Vitest, Playwright, oxlint, Tailwind) are included above; they are not shipped in the production bundle.',
  '',
]

await writeFile(path.join(root, 'docs', 'DEPENDENCIES.md'), lines.join('\n'))
console.log(`Wrote docs/DEPENDENCIES.md: ${seen.size} packages, ${needsReview.length} to review, ${unknown.length} unknown`)
