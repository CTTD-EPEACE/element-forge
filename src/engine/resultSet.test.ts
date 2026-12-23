import { describe, expect, it } from 'vitest'
import { buildResultSet } from './resultSet'

describe('buildResultSet', () => {
  it('generates, evaluates and ranks a bounded set', () => {
    const results = buildResultSet({ pool: ['H', 'O', 'Na'], count: 8, seed: 1 })
    expect(results).toHaveLength(8)
    for (const result of results) {
      expect(result.evaluation.formula).toBe(result.formula)
      expect(result.rank).toBeGreaterThan(0)
      expect(result.canonical.length).toBeGreaterThan(0)
    }
    expect(results.map((result) => result.rank)).toEqual(results.map((_, index) => index + 1))
  })

  it('is deterministic for a seed', () => {
    expect(buildResultSet({ pool: ['H', 'O'], count: 4, seed: 7 })).toEqual(
      buildResultSet({ pool: ['H', 'O'], count: 4, seed: 7 }),
    )
  })

  it('handles a single-element pool', () => {
    const results = buildResultSet({ pool: ['Fe'], count: 10 })
    expect(results.length).toBeGreaterThan(0)
    expect(results.length).toBeLessThanOrEqual(10)
  })
})
