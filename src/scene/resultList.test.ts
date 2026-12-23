import { describe, expect, it } from 'vitest'
import { buildResultSet } from '../engine/resultSet'
import {
  DEFAULT_RESULT_FILTERS,
  filterResults,
  mixMass,
  sortResults,
  virtualWindow,
} from './resultList'

const results = buildResultSet({ pool: ['H', 'O', 'Na', 'Cl', 'Fe'], count: 20, seed: 3 })

describe('filterResults', () => {
  it('searches by formula and element name', () => {
    const byFormula = filterResults(results, {
      ...DEFAULT_RESULT_FILTERS,
      query: results[0].formula,
    })
    expect(byFormula.length).toBeGreaterThan(0)

    const byName = filterResults(results, { ...DEFAULT_RESULT_FILTERS, query: 'iron' })
    expect(byName.length).toBeGreaterThan(0)
    for (const result of byName) {
      expect(result.evaluation.mix.entries.some((entry) => entry.symbol === 'Fe')).toBe(true)
    }
  })

  it('composes filters and resets cleanly', () => {
    const materialClass = results[0].evaluation.material.materialClass.value
    const filtered = filterResults(results, {
      ...DEFAULT_RESULT_FILTERS,
      materialClass,
      minConfidence: 'speculative',
    })
    for (const result of filtered) {
      expect(result.evaluation.material.materialClass.value).toBe(materialClass)
    }
    expect(filterResults(results, DEFAULT_RESULT_FILTERS)).toHaveLength(results.length)
  })
})

describe('sortResults', () => {
  it('orders by rank, mass and plausibility', () => {
    expect(sortResults(results, 'rank').map((result) => result.rank)).toEqual(
      results.map((result) => result.rank).sort((a, b) => a - b),
    )

    const masses = sortResults(results, 'mass').map(mixMass)
    expect(masses).toEqual([...masses].sort((a, b) => a - b))

    const plausibility = sortResults(results, 'plausibility').map(
      (result) => result.evaluation.plausibility.plausibility.value ?? 0,
    )
    expect(plausibility).toEqual([...plausibility].sort((a, b) => b - a))
  })
})

describe('virtualWindow', () => {
  it('keeps a 10k-row list to a handful of mounted rows', () => {
    const windowData = virtualWindow({
      count: 10_000,
      scrollTop: 5000 * 40,
      rowHeight: 40,
      viewportHeight: 400,
    })
    expect(windowData.end - windowData.start).toBeLessThan(30)
    expect(windowData.totalHeight).toBe(400_000)
    expect(windowData.offset).toBe(windowData.start * 40)
  })

  it('stays inside the list at both ends', () => {
    for (const scrollTop of [0, 9999, -100]) {
      const windowData = virtualWindow({
        count: 5,
        scrollTop,
        rowHeight: 40,
        viewportHeight: 400,
      })
      expect(windowData.start).toBeGreaterThanOrEqual(0)
      expect(windowData.end).toBeLessThanOrEqual(5)
      expect(windowData.end).toBeGreaterThanOrEqual(windowData.start)
    }
  })
})
