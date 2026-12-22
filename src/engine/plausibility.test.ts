import { describe, expect, it } from 'vitest'
import { classifyBonds } from './bonding'
import type { ElementMix } from './mix'
import { assignOxidationStates } from './oxidation'
import { scorePlausibility } from './plausibility'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const evaluate = (input: ElementMix, forced: Record<string, number> = {}) => {
  const oxidation = assignOxidationStates(input, forced)
  const bonding = classifyBonds(input, oxidation.assignments)
  return scorePlausibility({ mix: input, oxidation, bonding })
}

describe('scorePlausibility', () => {
  it('scores textbook compounds highly', () => {
    expect(evaluate(mix(['Na', 1], ['Cl', 1])).plausibility.value!).toBeGreaterThan(0.6)
    expect(evaluate(mix(['H', 2], ['O', 1])).plausibility.value!).toBeGreaterThan(0.6)
    expect(evaluate(mix(['Fe', 2], ['O', 3])).plausibility.value!).toBeGreaterThan(0.5)
  })

  it('returns every weighted factor, and the weights sum to 1', () => {
    const result = evaluate(mix(['H', 2], ['O', 1]))
    expect(result.successFactors.map((f) => f.id)).toEqual([
      'charge-balance',
      'octet',
      'oxidation-reliability',
      'bond-health',
      'data-coverage',
    ])
    const totalWeight = result.successFactors.reduce((sum, f) => sum + f.weight, 0)
    expect(totalWeight).toBeCloseTo(1)
  })

  it('stays within [0, 1]', () => {
    for (const input of [
      mix(['Fe', 1], ['O', 2]),
      mix(['Ne', 2]),
      mix(['U', 1]),
      mix(['H', 1]),
    ]) {
      const value = evaluate(input).plausibility.value!
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })

  it('ranks an exotic forced state below the ordinary one', () => {
    const normal = evaluate(mix(['Fe', 1], ['O', 3])).plausibility.value!
    const exotic = evaluate(mix(['Fe', 1], ['O', 3]), { Fe: 6 }).plausibility.value!
    expect(exotic).toBeLessThan(normal)
  })

  it('penalises an unbalanced charge', () => {
    const balanced = evaluate(mix(['Fe', 1], ['O', 3])).plausibility.value!
    const unbalanced = evaluate(mix(['Fe', 1], ['O', 2]), { Fe: 6 }).plausibility.value!
    expect(unbalanced).toBeLessThan(balanced)
  })

  it('flags an expanded octet in period 2', () => {
    const result = evaluate(mix(['Ne', 2]), { Ne: -1 })
    expect(result.warnings.some((w) => w.code === 'octet-violation')).toBe(true)
  })

  it('flags radioactive and synthetic inputs without rejecting them', () => {
    const radioactive = evaluate(mix(['U', 1], ['O', 2]))
    expect(radioactive.warnings.some((w) => w.code === 'radioactive-input')).toBe(true)
    expect(radioactive.plausibility.value).not.toBeNull()
  })

  it('warns on very large formulas but still scores them', () => {
    const result = evaluate(mix(['C', 60], ['H', 120]))
    expect(result.warnings.some((w) => w.code === 'high-stoichiometry')).toBe(true)
    expect(result.plausibility.value).not.toBeNull()
  })

  it('is deterministic and carries provenance', () => {
    const a = evaluate(mix(['Fe', 2], ['O', 3], ['C', 1]))
    const b = evaluate(mix(['Fe', 2], ['O', 3], ['C', 1]))
    expect(a).toEqual(b)
    expect(a.plausibility.source).toBe('weighted success factors')
    expect(a.plausibility.unit).toBe('')
  })

  it('handles a single atom', () => {
    const result = evaluate(mix(['Fe', 1]))
    expect(result.successFactors).toHaveLength(5)
    expect(result.plausibility.value).not.toBeNull()
  })
})
