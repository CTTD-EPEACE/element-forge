import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import { buildMarkdownReport, buildReportHtml, ACCURACY_DISCLAIMER } from './report'
import { buildResultSet } from './resultSet'
import { HAZARD_DISCLAIMER } from './hazards'

const water = evaluateMix({
  entries: [
    { symbol: 'H', count: 2 },
    { symbol: 'O', count: 1 },
  ],
})

const report = (overrides: Partial<Parameters<typeof buildMarkdownReport>[0]> = {}) =>
  buildMarkdownReport({
    results: [water],
    manifest: water.manifest,
    generatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  })

describe('buildMarkdownReport', () => {
  it('contains provenance and the disclaimers', () => {
    const text = report()
    expect(text).toContain(`engine ${water.manifest.engineVersion}`)
    expect(text).toContain(`dataset ${water.manifest.datasetVersion}`)
    expect(text).toContain(HAZARD_DISCLAIMER)
    expect(text).toContain(ACCURACY_DISCLAIMER)
    expect(text).toContain('## Provenance')
    expect(text).toContain('"engineVersion"')
  })

  it('prints engine values exactly (no reformatting drift)', () => {
    const text = report()
    expect(text).toContain(
      `${water.thermodynamics.metrics.enthalpyKjMol.value} kJ/mol`,
    )
    expect(text).toContain(`${water.thermodynamics.metrics.gibbsKjMol.value} kJ/mol`)
  })

  it('is deterministic for a fixed timestamp', () => {
    expect(report()).toBe(report())
  })

  it('handles a 50-result run', () => {
    const ranked = buildResultSet({ pool: ['H', 'O', 'Na', 'Cl'], count: 50, seed: 2 })
    const results = ranked.map((result) => result.evaluation)
    const text = report({ results, manifest: results[0].manifest })
    const rows = text.split('\n').filter((line) => /^\| \d+ \|/.test(line))
    expect(rows).toHaveLength(50)
  })

  it('lists the warnings', () => {
    const exotic = evaluateMix(
      { entries: [{ symbol: 'Cl', count: 1 }, { symbol: 'O', count: 2 }] },
      { forcedOxidationStates: { Cl: 3 } },
    )
    const text = report({ results: [exotic], manifest: exotic.manifest })
    expect(text).toContain('## Warnings')
    expect(text).toContain('exotic-oxidation-state')
  })
})

describe('buildReportHtml', () => {
  it('wraps the report in a print-ready document', () => {
    const html = buildReportHtml({
      results: [water],
      manifest: water.manifest,
      generatedAt: '2026-01-01T00:00:00.000Z',
    })
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).toContain('@media print')
    expect(html).toContain('<pre>')
    expect(html).toContain('Element Forge report')
    expect(html).toContain(HAZARD_DISCLAIMER)
  })
})
