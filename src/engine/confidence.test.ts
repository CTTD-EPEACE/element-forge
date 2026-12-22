import { describe, expect, it } from 'vitest'
import { findNearestAnalog, summarizeConfidence } from './confidence'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'
import { elementDataset } from '../data/elements'
import type { ConfidenceEntry } from './types'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const entry = (
  id: string,
  confidence: ConfidenceEntry['confidence'],
  known = true,
): ConfidenceEntry => ({ id, label: id, confidence, known })

describe('summarizeConfidence', () => {
  it('is the weakest link when coverage is good', () => {
    const summary = summarizeConfidence([
      entry('a', 'measured'),
      entry('b', 'derived'),
      entry('c', 'speculative'),
    ])
    expect(summary.weakest).toBe('speculative')
    expect(summary.coverage).toBe(1)
    expect(summary.aggregate).toBe('speculative')
  })

  it('downgrades when coverage is low', () => {
    const summary = summarizeConfidence([
      entry('a', 'derived'),
      entry('b', 'unknown', false),
      entry('c', 'unknown', false),
      entry('d', 'unknown', false),
    ])
    expect(summary.coverage).toBeCloseTo(0.25, 2)
    expect(summary.aggregate).toBe('unknown')
    expect(summary.explanation).toMatch(/coverage/i)
  })

  it('ignores unknown metrics that produced no value when finding the weakest link', () => {
    const summary = summarizeConfidence([entry('a', 'derived'), entry('b', 'unknown', false)])
    expect(summary.weakest).toBe('derived')
    expect(summary.explanation).toMatch(/missing: b/)
  })
})

describe('buildConfidenceReport', () => {
  it('explains an unknown result without crashing', () => {
    const { confidence } = evaluateMix(mix(['H', 1], ['He', 1]))
    expect(confidence.summary.aggregate).toBe('unknown')
    expect(confidence.summary.explanation).toMatch(/aggregate confidence is unknown/)
    expect(confidence.summary.explanation).toMatch(/Material class/)
  })

  it('nearest analog lists which properties were closest', () => {
    const { confidence } = evaluateMix(mix(['H', 1], ['He', 1]))
    expect(confidence.nearestAnalog).not.toBeNull()
    const properties = confidence.nearestAnalog!.properties
    expect(properties.length).toBeGreaterThan(0)
    for (let i = 1; i < properties.length; i++) {
      expect(properties[i - 1].delta).toBeLessThanOrEqual(properties[i].delta)
    }
    expect(confidence.summary.explanation).toContain('Nearest known analog')
  })

  it('records provenance: dataset, engine, rules and interpolations', () => {
    const { provenance } = evaluateMix(mix(['Fe', 1])).confidence
    expect(provenance.datasetVersion).toBe(elementDataset.version)
    expect(provenance.engineVersion.length).toBeGreaterThan(0)
    expect(provenance.entries.some((record) => record.kind === 'dataset')).toBe(true)
    expect(provenance.entries.some((record) => record.kind === 'model')).toBe(true)
    expect(provenance.entries.some((record) => record.kind === 'rule')).toBe(true)
    expect(provenance.entries.some((record) => record.kind === 'interpolation')).toBe(true)
  })

  it('keeps forced oxidation states in the provenance', () => {
    const { provenance } = evaluateMix(mix(['Fe', 1]), { forcedOxidationStates: { Fe: 6 } })
      .confidence
    expect(provenance.entries.some((record) => record.id === 'forced-oxidation')).toBe(true)
  })

  it('never crashes on an empty mix', () => {
    const { confidence } = evaluateMix(mix())
    expect(confidence.summary.aggregate).toBe('unknown')
    expect(confidence.summary.entries.length).toBeGreaterThan(0)
    expect(confidence.nearestAnalog).toBeNull()
  })

  it('is stable across runs', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(evaluateMix(input).confidence).toEqual(evaluateMix(input).confidence)
  })
})

describe('findNearestAnalog', () => {
  it('picks the smallest normalised distance and reports shared properties', () => {
    const analog = findNearestAnalog({
      averageElectronegativity: 2.8,
      electronegativitySpread: 1.2,
      atoms: 3,
      distinct: 2,
    })
    expect(analog).not.toBeNull()
    expect(analog!.id).toBe('water')
    expect(analog!.properties.map((property) => property.property)).toContain(
      'averageElectronegativity',
    )
  })

  it('returns null when nothing can be compared', () => {
    expect(findNearestAnalog({ aPropertyNoOneHas: 1 })).toBeNull()
  })
})
