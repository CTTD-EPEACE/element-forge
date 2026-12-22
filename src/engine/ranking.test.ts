import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'
import { canonicalBondGraph, rankResults } from './ranking'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const water = evaluateMix(mix(['H', 2], ['O', 1]))
const salt = evaluateMix(mix(['Na', 1], ['Cl', 1]))
const iron = evaluateMix(mix(['Fe', 1]))
const methane = evaluateMix(mix(['C', 1], ['H', 4]))
const helium = evaluateMix(mix(['He', 1]))

describe('canonicalBondGraph', () => {
  it('is order independent', () => {
    const a = evaluateMix(mix(['H', 2], ['O', 1]))
    const b = evaluateMix(mix(['O', 1], ['H', 2]))
    expect(canonicalBondGraph(a.mix, a.bonding)).toBe(canonicalBondGraph(b.mix, b.bonding))
  })

  it('separates different compositions', () => {
    const peroxide = evaluateMix(mix(['H', 2], ['O', 2]))
    expect(canonicalBondGraph(water.mix, water.bonding)).not.toBe(
      canonicalBondGraph(peroxide.mix, peroxide.bonding),
    )
  })
})

describe('rankResults', () => {
  it('ranks by descending score and numbers the shortlist', () => {
    const ranked = rankResults([water, salt, iron, methane, helium])
    expect(ranked).toHaveLength(5)
    ranked.forEach((result, index) => {
      expect(result.rank).toBe(index + 1)
      if (index > 0) expect(ranked[index - 1].score).toBeGreaterThanOrEqual(result.score)
    })
  })

  it('is reproducible for a seed', () => {
    const a = rankResults([water, salt, iron, methane, helium], { seed: 42 })
    const b = rankResults([water, salt, iron, methane, helium], { seed: 42 })
    expect(a.map((result) => result.formula)).toEqual(b.map((result) => result.formula))
    expect(a).toEqual(b)
  })

  it('collapses duplicate isomers to one entry', () => {
    const isomer = evaluateMix(mix(['O', 1], ['H', 2]))
    const ranked = rankResults([water, isomer, water])
    expect(ranked).toHaveLength(1)
    expect(ranked[0].formula).toBe('H2O')
  })

  it('keeps only the top N', () => {
    const ranked = rankResults([water, salt, iron, methane, helium], { topN: 3 })
    expect(ranked).toHaveLength(3)
    expect(ranked.map((result) => result.rank)).toEqual([1, 2, 3])
  })

  it('normalises custom weights and explains each entry', () => {
    const ranked = rankResults([water, salt], {
      weights: { plausibility: 1, stability: 1, interest: 0 },
    })
    for (const result of ranked) {
      expect(result.components.plausibility).toBeGreaterThanOrEqual(0)
      expect(result.components.plausibility).toBeLessThanOrEqual(1)
      expect(result.explanation.length).toBe(3)
      expect(result.explanation[0]).toMatch(/plausibility/)
    }
  })

  it('handles an empty stream and a zero top-N', () => {
    expect(rankResults([])).toEqual([])
    expect(rankResults([water], { topN: 0 })).toEqual([])
  })

  it('carries the full evaluation so the carousel can consume it directly', () => {
    const [first] = rankResults([water])
    expect(first.evaluation.formula).toBe('H2O')
    expect(first.evaluation.material.materialClass.value.length).toBeGreaterThan(0)
    expect(first.mix.entries).toEqual(water.mix.entries)
  })
})
