import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import { DATASET_HAZARD_SEVERITY, HAZARD_DISCLAIMER } from './hazards'
import type { ElementMix } from './mix'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

describe('collectHazards', () => {
  it('always carries the disclaimer, even with no flags', () => {
    const silicon = evaluateMix(mix(['Si', 1])).hazards
    expect(silicon.flags).toHaveLength(0)
    expect(silicon.overallSeverity).toBe('info')
    expect(silicon.disclaimer).toBe(HAZARD_DISCLAIMER)
  })

  it('keeps severity consistent with the element dataset hazards', () => {
    const uranium = evaluateMix(mix(['U', 1])).hazards
    expect(uranium.flags.find((flag) => flag.kind === 'radioactive')?.severity).toBe(
      DATASET_HAZARD_SEVERITY.radioactive,
    )

    const mercury = evaluateMix(mix(['Hg', 1])).hazards
    expect(mercury.flags.find((flag) => flag.kind === 'toxic')?.severity).toBe(
      DATASET_HAZARD_SEVERITY.toxic,
    )

    for (const flag of [...uranium.flags, ...mercury.flags]) {
      expect(['info', 'caution', 'danger', 'extreme']).toContain(flag.severity)
    }
  })

  it('is non-blocking: even an extreme mix returns a report', () => {
    const result = evaluateMix(mix(['U', 1], ['Na', 1], ['H', 2], ['O', 1]))
    expect(result.hazards.flags.length).toBeGreaterThan(0)
    expect(result.hazards.overallSeverity).toBe('extreme')
    expect(result.formula.length).toBeGreaterThan(0)
  })

  it('turns reactivity incompatibilities into flags', () => {
    const { hazards } = evaluateMix(mix(['Na', 1], ['H', 2], ['O', 1]))
    const water = hazards.flags.find((flag) => flag.id === 'incompatibility-alkali-water')
    expect(water).toBeDefined()
    expect(water?.kind).toBe('incompatible')
    expect(water?.severity).toBe('extreme')
    expect(water?.sources).toContain('alkali-metal-water')
  })

  it('flags simple asphyxiant gases', () => {
    const helium = evaluateMix(mix(['He', 1])).hazards
    expect(helium.flags.some((flag) => flag.kind === 'asphyxiation')).toBe(true)
  })

  it('orders flags by severity and reports the worst one', () => {
    const { hazards } = evaluateMix(mix(['F', 2], ['Na', 1]))
    const ranks = { info: 0, caution: 1, danger: 2, extreme: 3 } as const
    for (let i = 1; i < hazards.flags.length; i++) {
      expect(ranks[hazards.flags[i - 1].severity]).toBeGreaterThanOrEqual(
        ranks[hazards.flags[i].severity],
      )
    }
    expect(ranks[hazards.overallSeverity]).toBe(
      Math.max(...hazards.flags.map((flag) => ranks[flag.severity])),
    )
  })

  it('is exported with the run (plain JSON)', () => {
    const evaluation = evaluateMix(mix(['Na', 1], ['Cl', 1]))
    const roundTripped = JSON.parse(JSON.stringify(evaluation))
    expect(roundTripped.hazards.disclaimer).toBe(HAZARD_DISCLAIMER)
    expect(Array.isArray(roundTripped.hazards.flags)).toBe(true)
    expect(roundTripped.hazards.overallSeverity).toBe(evaluation.hazards.overallSeverity)
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(evaluateMix(input).hazards).toEqual(evaluateMix(input).hazards)
  })
})
