import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'
import { REALITY_WEIGHTS } from './reality'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

describe('assessReality', () => {
  it('finds water and table salt naturally occurring', () => {
    expect(evaluateMix(mix(['H', 2], ['O', 1])).reality.verdict.value).toBe('naturally-occurring')
    expect(evaluateMix(mix(['Na', 1], ['Cl', 1])).reality.verdict.value).toBe('naturally-occurring')
  })

  it('calls an exotic superheavy mix theoretical', () => {
    const reality = evaluateMix(mix(['U', 1], ['Ts', 1], ['Og', 1])).reality
    expect(reality.verdict.value).toBe('theoretical')
    expect(reality.limitingElements).toContain('Ts')
    expect(reality.synthesisFeasibility.value!).toBeLessThanOrEqual(0.2)
  })

  it('carries reasons, weights and confidence for every verdict', () => {
    const { reality } = evaluateMix(mix(['Si', 1], ['O', 2]))
    expect(reality.verdict.confidence).not.toBe('unknown')
    expect(reality.verdict.source.length).toBeGreaterThan(0)
    expect(reality.reasons.length).toBeGreaterThan(0)
    const totalWeight = reality.factors.reduce((sum, factor) => sum + factor.weight, 0)
    expect(totalWeight).toBeCloseTo(1, 6)
    expect(reality.factors.map((factor) => factor.id)).toEqual([
      'availability',
      'energetics',
      'conditions',
      'catalyst',
      'isotope',
    ])
    for (const factor of reality.factors) {
      expect(factor.contribution).toBeCloseTo(factor.weight * factor.value, 6)
      expect(REALITY_WEIGHTS[factor.id as keyof typeof REALITY_WEIGHTS]).toBe(factor.weight)
    }
  })

  it('estimates the required conditions', () => {
    const { circumstances } = evaluateMix(mix(['Na', 1], ['H', 2], ['O', 1])).reality
    expect(circumstances.temperatureK.value).toBeGreaterThan(0)
    expect(circumstances.pressureKPa.value).toBeGreaterThan(0)
    expect(circumstances.environment).toBe('inert / dry atmosphere')
    expect(circumstances.note.length).toBeGreaterThan(0)
  })

  it('scores abundant inputs above scarce ones', () => {
    const water = evaluateMix(mix(['H', 2], ['O', 1])).reality
    const exotic = evaluateMix(mix(['U', 1], ['Ts', 1], ['Og', 1])).reality
    expect(water.resourceAvailability.value!).toBeGreaterThan(exotic.resourceAvailability.value!)
    expect(water.costPressure.value!).toBeLessThan(exotic.costPressure.value!)
  })

  it('is deterministic for the same manifest', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(evaluateMix(input).reality).toEqual(evaluateMix(input).reality)
  })
})
