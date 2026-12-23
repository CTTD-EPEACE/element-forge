import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'
import { buildReactionProfile, TRANSITION_AT } from './progress'
import type { EngineOptions } from './types'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const profile = (input: ElementMix, options?: EngineOptions) =>
  buildReactionProfile(evaluateMix(input, options))

describe('buildReactionProfile', () => {
  it('makes H2 + O2 exothermic with a visible barrier', () => {
    const result = profile(mix(['H', 2], ['O', 2]))
    expect(result.enthalpyKjMol).toBeLessThan(0)
    expect(result.endothermic).toBe(false)
    expect(result.activationKjMol).toBeGreaterThan(0)

    const peak = Math.max(...result.curve.map((point) => point.energyKjMol))
    expect(peak).toBeGreaterThan(0)
    // The barrier clears both endpoints.
    expect(peak).toBeGreaterThan(Math.max(0, result.enthalpyKjMol))
  })

  it('clearly differs for an endothermic example', () => {
    const exothermic = profile(mix(['H', 2], ['O', 2]))
    const endothermic = profile(mix(['Ne', 1], ['F', 1]), {
      forcedOxidationStates: { Ne: -1, F: -1 },
    })

    expect(endothermic.endothermic).toBe(true)
    expect(endothermic.enthalpyKjMol).toBeGreaterThan(0)
    expect(endothermic.curve.at(-1)!.energyKjMol).toBeGreaterThan(0)
    expect(exothermic.endothermic).not.toBe(endothermic.endothermic)
  })

  it('matches the final result at the products stage', () => {
    const evaluation = evaluateMix(mix(['Na', 1], ['Cl', 1]))
    const result = buildReactionProfile(evaluation)
    const products = result.stages.find((stage) => stage.id === 'products')!
    expect(products.enthalpyKjMol).toBe(evaluation.thermodynamics.metrics.enthalpyKjMol.value)
    expect(products.gibbsKjMol).toBe(evaluation.thermodynamics.metrics.gibbsKjMol.value)
  })

  it('ties the duration to the activation estimate', () => {
    const noble = profile(mix(['He', 1]))
    const ordinary = profile(mix(['H', 2], ['O', 1]))
    expect(noble.activationKjMol).toBeGreaterThan(ordinary.activationKjMol)
    expect(noble.durationS).toBeGreaterThanOrEqual(ordinary.durationS)
  })

  it('samples a deterministic curve from 0 to ΔH', () => {
    const result = profile(mix(['Fe', 2], ['O', 3]))
    expect(result.curve).toHaveLength(41)
    expect(result.curve[0].energyKjMol).toBe(0)
    expect(result.curve.at(-1)!.energyKjMol).toBeCloseTo(result.enthalpyKjMol, 2)
    expect(result.stages.map((stage) => stage.progress)).toEqual([0, TRANSITION_AT, 1])
    expect(profile(mix(['Fe', 2], ['O', 3]))).toEqual(result)
  })
})
