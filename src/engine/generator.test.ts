import { describe, expect, it } from 'vitest'
import {
  generateCombinations,
  mulberry32,
  seededShuffle,
  takeCombinations,
} from './generator'
import { formatMix } from './mix'

const pool = ['H', 'O', 'Na', 'Cl']

describe('mulberry32', () => {
  it('is deterministic and stays in [0, 1)', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    for (let i = 0; i < 100; i++) {
      const value = a()
      expect(value).toBe(b())
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('seededShuffle', () => {
  it('keeps every element and is seed-deterministic', () => {
    const shuffled = seededShuffle(pool, 7)
    expect([...shuffled].sort()).toEqual([...pool].sort())
    expect(shuffled).toEqual(seededShuffle(pool, 7))
  })

  it('does not mutate the input', () => {
    const input = ['a', 'b', 'c', 'd', 'e']
    const copy = [...input]
    seededShuffle(input, 1)
    expect(input).toEqual(copy)
  })
})

describe('generateCombinations', () => {
  it('starts with single atoms, then pairs (by total atom count)', () => {
    const first = takeCombinations(generateCombinations({ pool, seed: 0 }), 10)
    const atomCounts = first.map((mix) => mix.entries.reduce((sum, e) => sum + e.count, 0))
    // size 1 (4 mixes), size 2 (H2, H-O, ... up to 10 items)
    expect(atomCounts.slice(0, 4)).toEqual([1, 1, 1, 1])
    expect(atomCounts.slice(4, 10).every((count) => count === 2)).toBe(true)
  })

  it('is deterministic for a seed and differs across seeds', () => {
    const run = (seed: number) =>
      takeCombinations(generateCombinations({ pool, seed }), 30).map(formatMix)

    expect(run(1)).toEqual(run(1))
    expect(run(1)).not.toEqual(run(2))
  })

  it('never repeats a mix', () => {
    const mixes = takeCombinations(generateCombinations({ pool, seed: 3 }), 500)
    expect(new Set(mixes.map(formatMix)).size).toBe(mixes.length)
  })

  it('has no cap - it keeps producing', () => {
    const mixes = takeCombinations(generateCombinations({ pool, seed: 0 }), 2000)
    expect(mixes).toHaveLength(2000)
  })

  it('filters by required and excluded elements', () => {
    const mixes = takeCombinations(
      generateCombinations({
        pool,
        seed: 0,
        filter: { requires: ['Na', 'Cl'], excludes: ['O'] },
      }),
      5,
    )
    expect(mixes.length).toBeGreaterThan(0)
    for (const mix of mixes) {
      const symbols = mix.entries.map((e) => e.symbol)
      expect(symbols).toContain('Na')
      expect(symbols).toContain('Cl')
      expect(symbols).not.toContain('O')
    }
  })

  it('filters by atom count, distinct elements and per-element count', () => {
    const mixes = takeCombinations(
      generateCombinations({
        pool,
        seed: 0,
        filter: {
          minAtoms: 3,
          maxAtoms: 4,
          maxDistinctElements: 2,
          maxCountPerElement: 3,
        },
      }),
      20,
    )
    expect(mixes.length).toBeGreaterThan(0)
    for (const mix of mixes) {
      const atoms = mix.entries.reduce((sum, e) => sum + e.count, 0)
      expect(atoms).toBeGreaterThanOrEqual(3)
      expect(atoms).toBeLessThanOrEqual(4)
      expect(mix.entries.length).toBeLessThanOrEqual(2)
      expect(mix.entries.every((e) => e.count <= 3)).toBe(true)
    }
  })

  it('supports an accept predicate for engine-level filters', () => {
    const mixes = takeCombinations(
      generateCombinations({
        pool,
        seed: 0,
        filter: { accept: (mix) => mix.entries.length === 2 && mix.entries.every((e) => e.count === 1) },
      }),
      6,
    )
    expect(mixes).toHaveLength(6)
    for (const mix of mixes) {
      expect(mix.entries).toHaveLength(2)
    }
  })
})
