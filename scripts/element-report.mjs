#!/usr/bin/env node
/**
 * Generates docs/ELEMENT_DATA_REPORT.md from src/data/elements.json.
 *
 * Usage: node scripts/element-report.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const datasetPath = path.join(root, 'src', 'data', 'elements.json')
const outputPath = path.join(root, 'docs', 'ELEMENT_DATA_REPORT.md')

const dataset = JSON.parse(await readFile(datasetPath, 'utf8'))
const elements = dataset.elements

const OPTIONAL_FIELDS = [
  ['electronegativityPauling', 'Pauling electronegativity'],
  ['ionizationEnergiesEv', 'ionization energies'],
  ['electronAffinityEv', 'electron affinity'],
  ['covalentRadiusPm', 'covalent radius'],
  ['vanDerWaalsRadiusPm', 'van der Waals radius'],
  ['meltingPointK', 'melting point'],
  ['boilingPointK', 'boiling point'],
  ['densityGcm3', 'density'],
  ['crustAbundancePpm', 'crust abundance'],
  ['oceanAbundancePpm', 'ocean abundance'],
  ['atmosphereAbundancePpm', 'atmosphere abundance'],
]

const isMissing = (value) => value === null || (Array.isArray(value) && value.length === 0)
const shortList = (symbols, limit = 12) =>
  symbols.length === 0
    ? '–'
    : `${symbols.slice(0, limit).join(', ')}${symbols.length > limit ? ` … (${symbols.length} total)` : ''}`

const countBy = (values) =>
  values.reduce((counts, value) => {
    counts[value] = (counts[value] ?? 0) + 1
    return counts
  }, {})

const confidenceCounts = countBy(
  elements.flatMap((element) => Object.values(element.provenance).map((entry) => entry.confidence)),
)
const sourceCounts = countBy(
  elements.flatMap((element) => Object.values(element.provenance).map((entry) => entry.source)),
)
const categoryCounts = countBy(elements.map((element) => element.category))
const phaseCounts = countBy(elements.map((element) => element.phaseAtStp))
const hazardCounts = countBy(elements.flatMap((element) => element.hazards))
const negativeStateElements = elements.filter((element) =>
  element.oxidationStates.some((state) => state.value < 0),
).length

const missingScore = (element) =>
  OPTIONAL_FIELDS.filter(([field]) => field.endsWith('AbundancePpm') === false && isMissing(element[field]))
    .length
const weakest = [...elements].sort((a, b) => missingScore(b) - missingScore(a)).slice(0, 10)

const lines = [
  '# Element data quality report',
  '',
  `Generated from \`src/data/elements.json\` (dataset v${dataset.version}, ${dataset.generatedAt}) by \`node scripts/element-report.mjs\`.`,
  '',
  `**${elements.length} elements**, all with unique atomic numbers and symbols. ` +
    `${negativeStateElements} elements have at least one negative oxidation state.`,
  '',
  '## Field coverage',
  '',
  '| Field | Present | Missing | Missing elements |',
  '| --- | ---: | ---: | --- |',
]

for (const [field, label] of OPTIONAL_FIELDS) {
  const missing = elements.filter((element) => isMissing(element[field])).map((element) => element.symbol)
  lines.push(`| ${label} | ${elements.length - missing.length} | ${missing.length} | ${shortList(missing)} |`)
}

lines.push(
  '',
  'Required fields (atomic number, symbol, name, mass, category, block, group, period, configuration, oxidation states, phase, provenance, ...) are present for all elements or fail the schema.',
  '',
  '## Provenance',
  '',
  '| Confidence | Entries |',
  '| --- | ---: |',
)
for (const [confidence, count] of Object.entries(confidenceCounts).sort((a, b) => b[1] - a[1])) {
  lines.push(`| ${confidence} | ${count} |`)
}

lines.push('', '| Source | Entries |', '| --- | ---: |')
for (const [source, count] of Object.entries(sourceCounts).sort((a, b) => b[1] - a[1])) {
  lines.push(`| ${source} | ${count} |`)
}

lines.push(
  '',
  '## Categories',
  '',
  '| Category | Elements |',
  '| --- | ---: |',
)
for (const [category, count] of Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])) {
  lines.push(`| ${category} | ${count} |`)
}

lines.push('', '## Phase at STP', '', '| Phase | Elements |', '| --- | ---: |')
for (const [phase, count] of Object.entries(phaseCounts).sort((a, b) => b[1] - a[1])) {
  lines.push(`| ${phase} | ${count} |`)
}

// ---- Earth abundance (EF-63) ----------------------------------------------
const crustPopulated = elements.filter((element) => element.crustAbundancePpm !== null)
const crustPositive = crustPopulated
  .filter((element) => element.crustAbundancePpm > 0)
  .sort((a, b) => b.crustAbundancePpm - a.crustAbundancePpm)
const rarest = [...crustPositive].reverse().slice(0, 10)
const syntheticWithAbundance = elements.filter(
  (element) =>
    element.synthetic &&
    ((element.crustAbundancePpm ?? 0) > 0 ||
      (element.oceanAbundancePpm ?? 0) > 0 ||
      (element.atmosphereAbundancePpm ?? 0) > 0),
)

lines.push(
  '',
  '## Earth abundance',
  '',
  `Crust: **${crustPopulated.length} / ${elements.length}** elements populated, ` +
    `ocean: **${elements.filter((element) => element.oceanAbundancePpm !== null).length}**, ` +
    `atmosphere: **${elements.filter((element) => element.atmosphereAbundancePpm !== null).length}**. ` +
    'Values are ppm by mass (crust, ocean) and ppm by volume (atmosphere); `null` means no published value.',
  '',
  '### Most abundant in the crust (ppm by mass)',
  '',
  '| Element | Crust ppm |',
  '| --- | ---: |',
)
for (const element of crustPositive.slice(0, 10)) {
  lines.push(`| ${element.symbol} (${element.name}) | ${element.crustAbundancePpm} |`)
}

lines.push('', '### Rarest in the crust (ppm by mass)', '', '| Element | Crust ppm |', '| --- | ---: |')
for (const element of rarest) {
  lines.push(`| ${element.symbol} (${element.name}) | ${element.crustAbundancePpm} |`)
}

lines.push(
  '',
  syntheticWithAbundance.length === 0
    ? '- All synthetic elements have zero natural abundance.'
    : `- **Data problem:** synthetic elements with non-zero abundance: ${syntheticWithAbundance
        .map((element) => element.symbol)
        .join(', ')}`,
)

lines.push(
  '',
  '## Hazard markers',
  '',
  '> Informational only - not a safety assessment.',
  '',
  '| Hazard | Elements |',
  '| --- | ---: |',
)
for (const [hazard, count] of Object.entries(hazardCounts).sort((a, b) => b[1] - a[1])) {
  lines.push(`| ${hazard} | ${count} |`)
}

lines.push(
  '',
  '## Elements with the most missing optional fields',
  '',
  '| Element | Missing (excl. abundance) |',
  '| --- | ---: |',
)
for (const element of weakest) {
  lines.push(`| ${element.symbol} (${element.name}) | ${missingScore(element)} / ${OPTIONAL_FIELDS.length - 3} |`)
}

lines.push(
  '',
  '## Notes',
  '',
  '- `null` means unknown, never zero.',
  '- Earth abundance is curated (EF-63): ppm by mass for crust and ocean, ppm by volume for the atmosphere, each with its own provenance.',
  "- Superheavy-element values are frequently interpolated in the source; check each field's `provenance`.",
  '- Hazard markers are curated and speculative; the engine must link the disclaimer.',
  '',
)

await writeFile(outputPath, lines.join('\n'))
console.log(`Wrote ${path.relative(root, outputPath)} (${elements.length} elements)`)
