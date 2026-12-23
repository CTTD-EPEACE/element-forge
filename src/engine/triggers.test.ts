import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import { HAZARD_DISCLAIMER } from './hazards'
import type { ElementMix } from './mix'
import { TRIGGER_KINDS } from './types'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

describe('findTriggers', () => {
  it('triggers alkali metal + water', () => {
    const { triggers } = evaluateMix(mix(['Na', 1], ['H', 2], ['O', 1])).triggers
    const water = triggers.find((trigger) => trigger.kind === 'water')
    expect(water).toBeDefined()
    expect(water?.severity).toBe('extreme')
    expect(water?.kinetics).toBe('spontaneous')
    expect(water?.source).toBe('alkali-metal-water')
    expect(water?.explanation.length).toBeGreaterThan(0)
    expect(water?.confidence).not.toBe('unknown')
  })

  it('gives noble gases no trigger', () => {
    for (const symbol of ['He', 'Ne', 'Ar']) {
      const report = evaluateMix(mix([symbol, 1])).triggers
      expect(report.triggers, symbol).toHaveLength(0)
      expect(report.inert, symbol).toBe(true)
      expect(report.disclaimer).toBe(HAZARD_DISCLAIMER)
    }
  })

  it('gives every trigger a severity, confidence and explanation', () => {
    const { triggers } = evaluateMix(mix(['H', 2], ['O', 1], ['C', 1], ['Na', 1])).triggers
    expect(triggers.length).toBeGreaterThan(0)
    for (const trigger of triggers) {
      expect(['info', 'caution', 'danger', 'extreme']).toContain(trigger.severity)
      expect(['spontaneous', 'needs-activation', 'inert']).toContain(trigger.kinetics)
      expect(trigger.confidence).toBeDefined()
      expect(trigger.source.length).toBeGreaterThan(0)
      expect(trigger.explanation.length).toBeGreaterThan(0)
    }
  })

  it('keeps at most one trigger per kind, most severe first', () => {
    const { triggers } = evaluateMix(mix(['Na', 1], ['H', 2], ['O', 1], ['Cl', 1])).triggers
    const kinds = triggers.map((trigger) => trigger.kind)
    expect(new Set(kinds).size).toBe(kinds.length)
    const ranks = { info: 0, caution: 1, danger: 2, extreme: 3 } as const
    for (let i = 1; i < triggers.length; i++) {
      expect(ranks[triggers[i - 1].severity]).toBeGreaterThanOrEqual(ranks[triggers[i].severity])
    }
    for (const kind of kinds) expect(TRIGGER_KINDS).toContain(kind)
  })

  it('adds flammable range hints', () => {
    const { triggers } = evaluateMix(mix(['H', 2], ['O', 1])).triggers
    const heat = triggers.find((trigger) => trigger.kind === 'heat')
    expect(heat?.range).toContain('4-75 vol%')
  })

  it('is informational only: it always carries the disclaimer', () => {
    const report = evaluateMix(mix(['U', 1])).triggers
    expect(report.disclaimer).toBe(HAZARD_DISCLAIMER)
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(evaluateMix(input).triggers).toEqual(evaluateMix(input).triggers)
  })
})
