/**
 * Report generator (EF-47).
 *
 * Produces a Markdown report and a print-ready HTML version from a run:
 * manifest, summary table for every result, detailed metric tables for the
 * top results, warnings, explanations, provenance and the disclaimers.
 *
 * Values are written with their raw engine representation (never re-rounded),
 * so the report matches the app exactly.
 */

import { HAZARD_DISCLAIMER } from './hazards'
import type { EngineEvaluation } from './evaluate'
import type { RunManifest } from './manifest'
import type { EngineWarning, Explanation, Metric } from './types'

export const ACCURACY_DISCLAIMER =
  'Element Forge is a research and education tool built on heuristic estimates, not a simulation. It does not provide synthesis instructions, and hazard flags are informational only.'

export interface ReportInput {
  /** Evaluations to report (already ranked or in the order to present). */
  results: EngineEvaluation[]
  manifest: RunManifest
  generatedAt?: string
  title?: string
  /** Optional scene snapshot data URL (shown in the HTML report). */
  sceneImage?: string | null
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

/** Exact engine value, unit appended as-is - no reformatting. */
function formatMetric(metric: Metric): string {
  return metric.value === null ? 'unknown' : `${metric.value}${metric.unit ? ` ${metric.unit}` : ''}`
}

function warningKey(warning: EngineWarning): string {
  return `${warning.code}|${warning.title}`
}

function dedupeWarnings(results: EngineEvaluation[]): EngineWarning[] {
  const seen = new Map<string, EngineWarning>()
  for (const evaluation of results) {
    for (const warning of evaluation.warnings) {
      if (!seen.has(warningKey(warning))) seen.set(warningKey(warning), warning)
    }
  }
  const rank = { info: 0, caution: 1, exotic: 2 } as const
  return [...seen.values()].sort(
    (a, b) => rank[b.severity] - rank[a.severity] || a.code.localeCompare(b.code),
  )
}

function conditionsLine(manifest: RunManifest): string {
  const { temperatureK, pressureKPa, catalyst, durationS, environment } = manifest.conditions
  return `${temperatureK} K, ${pressureKPa} kPa, ${environment}, ${durationS} s, catalyst: ${catalyst ?? 'none'}`
}

function metricTable(evaluation: EngineEvaluation): string[] {
  const rows: string[] = [
    '| Metric | Value | Confidence | Source |',
    '| --- | --- | --- | --- |',
  ]
  const add = (label: string, metric: Metric) => {
    rows.push(
      `| ${escapeCell(label)} | ${escapeCell(formatMetric(metric))} | ${metric.confidence} | ${escapeCell(metric.source)} |`,
    )
  }

  for (const [key, metric] of Object.entries(evaluation.thermodynamics.metrics)) {
    add(`Thermodynamics ${key}`, metric)
  }
  add('Plausibility', evaluation.plausibility.plausibility)
  add('Material class', {
    value: null,
    unit: evaluation.material.materialClass.value,
    confidence: evaluation.material.materialClass.confidence,
    source: evaluation.material.materialClass.source,
  })
  add('Phase', {
    value: null,
    unit: evaluation.material.phase.value,
    confidence: evaluation.material.phase.confidence,
    source: evaluation.material.phase.source,
  })
  add('Density', evaluation.material.densityGcm3)
  add('Hardness', evaluation.material.hardnessMohs)
  add('Band gap', evaluation.electronic.bandGapEv)
  add('Conductivity', {
    value: null,
    unit: evaluation.electronic.conductivity.value,
    confidence: evaluation.electronic.conductivity.confidence,
    source: evaluation.electronic.conductivity.source,
  })
  add('Magnetism', {
    value: null,
    unit: evaluation.electronic.magnetism.value,
    confidence: evaluation.electronic.magnetism.confidence,
    source: evaluation.electronic.magnetism.source,
  })
  add('Reactivity index', evaluation.reactivity.reactivityIndex)
  add('Corrosion resistance', evaluation.reactivity.corrosionResistance)
  add('Resource availability', evaluation.reality.resourceAvailability)
  add('Synthesis feasibility', evaluation.reality.synthesisFeasibility)
  return rows
}

function explanationSection(explanations: Explanation[]): string[] {
  const lines: string[] = []
  const byCategory = new Map<string, Explanation[]>()
  for (const explanation of explanations) {
    const list = byCategory.get(explanation.category) ?? []
    list.push(explanation)
    byCategory.set(explanation.category, list)
  }
  for (const [category, list] of [...byCategory.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`### ${category}`, '')
    for (const explanation of list.sort((a, b) => a.id.localeCompare(b.id))) {
      lines.push(`- ${explanation.hedged ? '_Estimated:_ ' : ''}${explanation.text}`)
    }
    lines.push('')
  }
  return lines
}

export function buildMarkdownReport({
  results,
  manifest,
  generatedAt = new Date().toISOString(),
  title,
  sceneImage = null,
}: ReportInput): string {
  const top = results[0] ?? null
  const heading = title ?? (top ? `${top.formula} run` : 'Run')

  const lines: string[] = [
    `# Element Forge report - ${heading}`,
    '',
    `Generated ${generatedAt} · run ${manifest.seed} seed · engine ${manifest.engineVersion} · dataset ${manifest.datasetVersion}`,
    '',
    '## Inputs',
    '',
    `- Mix: ${manifest.inputs.entries.map((entry) => `${entry.symbol}${entry.count > 1 ? entry.count : ''}`).join('') || 'empty'}`,
    `- Conditions: ${conditionsLine(manifest)}`,
    '',
    '## Method and limitations',
    '',
    'Element Forge estimates properties with documented chemistry heuristics (bond polarity, VSEPR, valence counting, abundance-weighted reality checks). Values are estimates with a confidence label; the "unknown" bucket is a first-class outcome. Kinetics, crystal polymorphs, isotopes and solvent effects are not modelled. See `docs/METHODOLOGY.md` for the full method and limits.',
    '',
    '## Results',
    '',
    '| # | Formula | Material | Plausibility | ΔH (kJ/mol) | ΔG (kJ/mol) | Reality |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ]

  results.forEach((evaluation, index) => {
    lines.push(
      `| ${index + 1} | ${escapeCell(evaluation.formula)} | ${evaluation.material.materialClass.value} | ${evaluation.plausibility.plausibility.value ?? 'unknown'} | ${evaluation.thermodynamics.metrics.enthalpyKjMol.value ?? 'unknown'} | ${evaluation.thermodynamics.metrics.gibbsKjMol.value ?? 'unknown'} | ${evaluation.reality.verdict.value} |`,
    )
  })
  lines.push('')

  if (top) {
    lines.push(`## Metrics - top result (${top.formula})`, '')
    lines.push(...metricTable(top), '')

    lines.push('## Verdict', '')
    lines.push(top.verdict.narrative, '')

    const warnings = dedupeWarnings(results)
    lines.push(`## Warnings (${warnings.length})`, '')
    if (warnings.length === 0) {
      lines.push('No warnings.', '')
    } else {
      lines.push('| Severity | Code | Title | Message |', '| --- | --- | --- | --- |')
      for (const warning of warnings) {
        lines.push(
          `| ${warning.severity} | ${warning.code} | ${escapeCell(warning.title)} | ${escapeCell(warning.message)} |`,
        )
      }
      lines.push('')
    }

    lines.push('## Explanations', '')
    lines.push(...explanationSection(top.explanations))

    lines.push('## Provenance', '')
    lines.push(
      `- Engine ${top.manifest.engineVersion}, element dataset ${top.manifest.datasetVersion}`,
      `- Aggregate confidence: ${top.confidence.summary.aggregate} (${top.confidence.summary.explanation})`,
      `- Nearest known analog: ${top.confidence.nearestAnalog?.label ?? 'none'}`,
      '',
    )
    for (const entry of top.confidence.provenance.entries.slice(0, 12)) {
      lines.push(`- ${entry.kind}: ${entry.label} - ${entry.detail}`)
    }
    lines.push('')

    lines.push('## Manifest (reproducible)', '', '```json')
    lines.push(JSON.stringify(manifest, null, 2))
    lines.push('```', '')
  }

  if (sceneImage) {
    lines.push('## Scene', '', `![Scene snapshot](${sceneImage})`, '')
  }

  lines.push('## Disclaimer', '', HAZARD_DISCLAIMER, '', ACCURACY_DISCLAIMER, '')

  return lines.join('\n')
}

/** Print-ready HTML version of the same report (the PDF path). */
export function buildReportHtml(input: ReportInput): string {
  const markdown = buildMarkdownReport(input)
  const escaped = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Element Forge report</title>
<style>
  body { font-family: ui-sans-serif, system-ui, sans-serif; margin: 2rem; color: #0f172a; }
  pre { white-space: pre-wrap; word-break: break-word; font-size: 10px; line-height: 1.45; }
  @media print {
    @page { margin: 14mm; }
    body { margin: 0; font-size: 10pt; }
    pre { font-size: 8pt; }
  }
</style>
</head>
<body>
${input.sceneImage ? `<img src="${input.sceneImage}" alt="Scene snapshot" style="max-width:100%" />` : ''}
<pre>${escaped}</pre>
</body>
</html>`
}

/** Open the print view in a new window (the browser's "Save as PDF"). */
export function printReport(input: ReportInput): boolean {
  if (typeof window === 'undefined') return false
  const printWindow = window.open('', '_blank')
  if (!printWindow) return false
  printWindow.document.write(buildReportHtml(input))
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
  return true
}
