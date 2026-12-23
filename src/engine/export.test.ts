import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import {
  annotatePng,
  canvasToPngDataUrl,
  csvEscape,
  decodePermalink,
  encodePermalink,
  exportToCsv,
  exportToJson,
  importFromJson,
  manifestFromHash,
  permalinkHash,
} from './export'
import { hashManifest } from './manifest'
import type { ElementMix } from './mix'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const evaluation = evaluateMix(mix(['H', 2], ['O', 1]))

describe('JSON export', () => {
  it('round-trips to the same manifest and run id', () => {
    const imported = importFromJson(exportToJson(evaluation))!
    expect(imported.manifest).toEqual(evaluation.manifest)
    expect(imported.runId).toBe(evaluation.runId)
    expect(hashManifest(imported.manifest)).toBe(evaluation.runId)
  })

  it('includes the dataset and engine versions', () => {
    const imported = importFromJson(exportToJson(evaluation))!
    expect(imported.manifest.engineVersion.length).toBeGreaterThan(0)
    expect(imported.manifest.datasetVersion).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('rejects malformed JSON', () => {
    expect(importFromJson('nope')).toBeNull()
    expect(importFromJson('{"kind":"other"}')).toBeNull()
  })

  it('carries the disclaimer with the data', () => {
    const imported = importFromJson(exportToJson(evaluation))!
    expect(imported.disclaimer).toContain('does not provide synthesis instructions')
    expect(imported.disclaimer).toContain('not a safety assessment')

    const csv = exportToCsv(evaluation)
    expect(csv).toContain('disclaimer.synthesis')
    expect(csv).toContain('does not provide synthesis instructions')
    expect(csv).toContain('disclaimer.hazard')
  })
})

describe('CSV export', () => {
  it('has a header, conditions and one row per metric and warning', () => {
    const csv = exportToCsv(evaluation)
    const lines = csv.split('\n')
    expect(lines[0]).toBe('path,label,value,unit,confidence,source')
    expect(csv).toContain('thermodynamics.enthalpyKjMol')
    expect(csv).toContain('conditions.temperatureK')
    for (const warning of evaluation.warnings) {
      expect(csv).toContain(`warning.${warning.code}`)
    }
  })

  it('escapes commas and quotes', () => {
    expect(csvEscape('a,b')).toBe('"a,b"')
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""')
    expect(csvEscape('plain')).toBe('plain')
  })
})

describe('permalink', () => {
  it('round-trips the manifest through the hash', async () => {
    const hash = await permalinkHash(evaluation.manifest)
    expect(hash.startsWith('#run=')).toBe(true)

    const restored = await manifestFromHash(hash)
    expect(restored).toEqual(evaluation.manifest)
    expect(hashManifest(restored!)).toBe(evaluation.runId)
  })

  it('is deterministic for the same manifest', async () => {
    expect(await encodePermalink(evaluation.manifest)).toBe(
      await encodePermalink(evaluation.manifest),
    )
  })

  it('rejects garbage', async () => {
    expect(await decodePermalink('x123')).toBeNull()
    expect(await manifestFromHash('#nope=1')).toBeNull()
    expect(await decodePermalink('u!!!')).toBeNull()
  })
})

describe('PNG capture', () => {
  it('returns null without a canvas', () => {
    expect(canvasToPngDataUrl(null)).toBeNull()
  })

  it('falls back to the original image when it cannot annotate', async () => {
    const input = 'data:image/png;base64,AAAA'
    expect(await annotatePng(input, 'caveat')).toBe(input)
  })
})
