import { describe, expect, it } from 'vitest'
import { classifyBonds } from './bonding'
import type { ElementMix } from './mix'
import { assignOxidationStates } from './oxidation'
import { computeThermodynamics, STANDARD_TEMPERATURE_K } from './thermodynamics'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const evaluate = (input: ElementMix) => {
  const oxidation = assignOxidationStates(input)
  const bonding = classifyBonds(input, oxidation.assignments)
  return computeThermodynamics({ mix: input, oxidation, bonding })
}

describe('computeThermodynamics', () => {
  it('is exothermic and spontaneous for water formation', () => {
    const { metrics } = evaluate(mix(['H', 2], ['O', 1]))
    expect(metrics.enthalpyKjMol.value!).toBeLessThan(0)
    expect(metrics.gibbsKjMol.value!).toBeLessThan(0)
    expect(metrics.heatKj.value!).toBeGreaterThan(0)
    expect(metrics.totalEnergyEv.value!).toBeLessThan(0)
  })

  it('honours ΔG = ΔH − TΔS', () => {
    const { metrics } = evaluate(mix(['Na', 1], ['Cl', 1]))
    const expected =
      metrics.enthalpyKjMol.value! -
      (STANDARD_TEMPERATURE_K * metrics.entropyJmolK.value!) / 1000
    expect(metrics.gibbsKjMol.value!).toBeCloseTo(expected, 1)
  })

  it('yields zero for an element in its reference state', () => {
    const { metrics } = evaluate(mix(['N', 2]))
    expect(metrics.enthalpyKjMol.value).toBe(0)
    expect(metrics.gibbsKjMol.value).toBe(0)
    expect(metrics.entropyJmolK.value).toBe(0)
    expect(metrics.enthalpyKjMol.confidence).toBe('derived')
  })

  it('releases more energy with more bonds', () => {
    const water = evaluate(mix(['H', 2], ['O', 1])).metrics.enthalpyKjMol.value!
    const methane = evaluate(mix(['C', 1], ['H', 4])).metrics.enthalpyKjMol.value!
    expect(methane).toBeLessThan(water)
  })

  it('keeps every metric finite and labelled speculative', () => {
    const { metrics } = evaluate(mix(['Fe', 2], ['O', 3], ['C', 1]))
    for (const metric of Object.values(metrics)) {
      expect(Number.isFinite(metric.value)).toBe(true)
      expect(metric.confidence).toBe('speculative')
      expect(metric.source.length).toBeGreaterThan(0)
    }
  })

  it('warns about thermodynamics of a charged formula', () => {
    const input = mix(['Fe', 1], ['O', 2])
    const oxidation = assignOxidationStates(input, { Fe: 6 })
    const bonding = classifyBonds(input, oxidation.assignments)
    const { warnings } = computeThermodynamics({ mix: input, oxidation, bonding })
    expect(warnings.some((w) => w.code === 'charge-imbalance')).toBe(true)
  })

  it('weights heteronuclear pairs by the product of counts', () => {
    // H2O2 has equal counts for H and O but they are different elements.
    const { metrics } = evaluate(mix(['H', 2], ['O', 2]))
    expect(metrics.enthalpyKjMol.value!).toBeLessThan(0)
  })

  it('is deterministic', () => {
    const input = mix(['C', 1], ['H', 4])
    expect(evaluate(input)).toEqual(evaluate(input))
  })
})
