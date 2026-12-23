/**
 * Always-produce-output fuzz suite (EF-38).
 *
 * Seeded, so it is reproducible: 60 random mixes (common + exotic elements,
 * random counts and random forced oxidation states) must each yield either an
 * evaluation or an explainable diagnostic, never a throw. Invalid inputs must
 * surface as diagnostics.
 */

import { describe, expect, it } from 'vitest'
import { evaluateMixGuaranteed } from './guarantee'
import { mulberry32 } from './generator'
import type { ElementMix } from './mix'

const POOL = [
  'H', 'He', 'Li', 'C', 'N', 'O', 'F', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar',
  'K', 'Ca', 'Ti', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se',
  'Br', 'Kr', 'Rb', 'Sr', 'Zr', 'Nb', 'Mo', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn',
  'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Nd', 'Sm', 'Eu', 'Gd', 'Tb', 'Dy',
  'Ho', 'Er', 'Tm', 'Yb', 'Lu', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg',
  'Tl', 'Pb', 'Bi', 'Th', 'U', 'Np', 'Pu', 'Am', 'Cm', 'Ts', 'Og',
]

function randomMix(random: () => number): ElementMix {
  const size = 1 + Math.floor(random() * 6)
  const entries = Array.from({ length: size }, () => ({
    symbol: POOL[Math.floor(random() * POOL.length)],
    count: 1 + Math.floor(random() * 4),
  }))
  return { entries }
}

describe('evaluateMixGuaranteed fuzz', () => {
  it('never throws for in-range inputs and always produces something', () => {
    const random = mulberry32(0x5eed)
    for (let run = 0; run < 60; run++) {
      const mix = randomMix(random)
      const forced: Record<string, number> = {}
      if (random() < 0.5) {
        forced[mix.entries[0].symbol] = Math.floor(random() * 13) - 4 // -4..8
      }

      const result = evaluateMixGuaranteed(mix, { forcedOxidationStates: forced })
      const context = JSON.stringify({ mix, forced })

      expect(result.evaluation !== null || result.diagnostics.length > 0, context).toBe(true)
      if (result.evaluation) {
        expect(result.evaluation.formula.length, context).toBeGreaterThan(0)
        expect(Math.abs(result.evaluation.electronShifts.netCharge), context).toBeLessThan(1e-6)
        expect(result.evaluation.warnings.length, context).toBeGreaterThanOrEqual(0)
      } else {
        expect(result.diagnostics.length, context).toBeGreaterThan(0)
      }
    }
  })

  it('is deterministic', () => {
    const mix = { entries: [{ symbol: 'Fe', count: 2 }, { symbol: 'O', count: 3 }] }
    expect(evaluateMixGuaranteed(mix)).toEqual(evaluateMixGuaranteed(mix))
  })
})

describe('evaluateMixGuaranteed invalid inputs', () => {
  it('rejects negative and fractional counts with diagnostics', () => {
    const negative = evaluateMixGuaranteed({ entries: [{ symbol: 'H', count: -2 }] })
    expect(negative.ok).toBe(false)
    expect(negative.evaluation).toBeNull()
    expect(negative.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'invalid-count',
      'empty-mix',
    ])

    const fractional = evaluateMixGuaranteed({ entries: [{ symbol: 'O', count: 1.5 }] })
    expect(fractional.ok).toBe(false)
    expect(fractional.diagnostics[0].code).toBe('invalid-count')
  })

  it('drops unknown symbols but still evaluates the rest', () => {
    const result = evaluateMixGuaranteed({
      entries: [
        { symbol: 'Xx', count: 1 },
        { symbol: 'H', count: 2 },
        { symbol: 'O', count: 1 },
      ],
    })
    expect(result.ok).toBe(true)
    expect(result.evaluation?.formula).toBe('H2O')
    expect(result.diagnostics.some((diagnostic) => diagnostic.code === 'unknown-element')).toBe(true)
  })

  it('explains an empty result', () => {
    const result = evaluateMixGuaranteed({ entries: [] })
    expect(result.ok).toBe(false)
    expect(result.evaluation).toBeNull()
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0].code).toBe('empty-mix')
    expect(result.diagnostics[0].message.length).toBeGreaterThan(0)
  })
})
