import { describe, expect, it } from 'vitest'
import { distinctElements, formatMix, normalizeMix, totalAtoms } from './mix'

describe('element mix utilities', () => {
  it('merges duplicate symbols and sorts entries', () => {
    expect(normalizeMix({ entries: [{ symbol: 'O', count: 1 }, { symbol: 'H', count: 2 }, { symbol: 'O', count: 1 }] }))
      .toEqual({ entries: [{ symbol: 'H', count: 2 }, { symbol: 'O', count: 2 }] })
  })

  it('drops non-positive and non-integer counts', () => {
    expect(normalizeMix({ entries: [{ symbol: 'Fe', count: 0 }, { symbol: 'C', count: -2 }, { symbol: 'Au', count: 1.5 }, { symbol: 'Na', count: 1 }] }))
      .toEqual({ entries: [{ symbol: 'Na', count: 1 }] })
  })

  it('counts atoms and distinct elements', () => {
    const mix = { entries: [{ symbol: 'H', count: 2 }, { symbol: 'O', count: 1 }] }
    expect(totalAtoms(mix)).toBe(3)
    expect(distinctElements(mix)).toBe(2)
  })

  it('formats a formula', () => {
    expect(formatMix({ entries: [{ symbol: 'H', count: 2 }, { symbol: 'O', count: 1 }] })).toBe('H2O')
    expect(formatMix({ entries: [{ symbol: 'Fe', count: 2 }, { symbol: 'C', count: 1 }] })).toBe('Fe2C')
  })
})
