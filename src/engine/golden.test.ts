/**
 * Golden tests against known compounds (EF-17).
 *
 * Following docs/METHODOLOGY.md, these assert classification and direction -
 * bond type, oxidation states, charge neutrality, a plausibility floor - not
 * exact numbers, because the engine is heuristic.
 */

import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'
import type { BondType } from './types'

interface Golden {
  name: string
  mix: [string, number][]
  formula: string
  /** Expected oxidation states, per distinct element. */
  states?: Record<string, number>
  primary?: BondType
  /** Minimum plausibility the compound must reach. */
  minPlausibility: number
  /** Expected bond order for the first bond (diatomics). */
  bondOrder?: number
}

const GOLDEN: Golden[] = [
  {
    name: 'water',
    mix: [['H', 2], ['O', 1]],
    formula: 'H2O',
    states: { H: 1, O: -2 },
    primary: 'polar-covalent',
    minPlausibility: 0.6,
  },
  {
    name: 'table salt',
    mix: [['Na', 1], ['Cl', 1]],
    formula: 'NaCl',
    states: { Na: 1, Cl: -1 },
    primary: 'ionic',
    minPlausibility: 0.6,
  },
  {
    name: 'methane',
    mix: [['C', 1], ['H', 4]],
    formula: 'CH4',
    states: { C: -4, H: 1 },
    primary: 'covalent',
    minPlausibility: 0.6,
  },
  {
    name: 'ammonia',
    mix: [['N', 1], ['H', 3]],
    formula: 'NH3',
    states: { N: -3, H: 1 },
    primary: 'polar-covalent',
    minPlausibility: 0.5,
  },
  {
    name: 'carbon dioxide',
    mix: [['C', 1], ['O', 2]],
    formula: 'CO2',
    states: { C: 4, O: -2 },
    primary: 'polar-covalent',
    minPlausibility: 0.5,
  },
  {
    name: 'sulfuric acid',
    mix: [['H', 2], ['S', 1], ['O', 4]],
    formula: 'H2SO4',
    states: { H: 1, S: 6, O: -2 },
    minPlausibility: 0.4,
  },
  {
    name: 'calcium carbonate',
    mix: [['Ca', 1], ['C', 1], ['O', 3]],
    formula: 'CaCO3',
    states: { Ca: 2, C: 4, O: -2 },
    minPlausibility: 0.4,
  },
  {
    name: 'potassium permanganate',
    mix: [['K', 1], ['Mn', 1], ['O', 4]],
    formula: 'KMnO4',
    states: { K: 1, Mn: 7, O: -2 },
    minPlausibility: 0.4,
  },
  {
    name: 'silicon dioxide',
    mix: [['Si', 1], ['O', 2]],
    formula: 'SiO2',
    states: { Si: 4, O: -2 },
    primary: 'polar-covalent',
    minPlausibility: 0.4,
  },
  {
    name: 'hydrogen fluoride',
    mix: [['H', 1], ['F', 1]],
    formula: 'HF',
    states: { H: 1, F: -1 },
    primary: 'polar-covalent',
    minPlausibility: 0.5,
  },
  {
    name: 'ethane',
    mix: [['C', 2], ['H', 6]],
    formula: 'C2H6',
    // C(-3) is not in the dataset, so no states are asserted - only that the
    // mix is evaluated and ranked without crashing.
    minPlausibility: 0.5,
  },
  {
    name: 'nitrogen',
    mix: [['N', 2]],
    formula: 'N2',
    states: { N: 0 },
    bondOrder: 3,
    minPlausibility: 0.3,
  },
  {
    name: 'oxygen',
    mix: [['O', 2]],
    formula: 'O2',
    states: { O: 0 },
    bondOrder: 2,
    minPlausibility: 0.3,
  },
  {
    name: 'iron carbide',
    mix: [['Fe', 3], ['C', 1]],
    formula: 'Fe3C',
    // ΔEN(Fe, C) ~ 0.9 puts this in the polar-covalent band of the documented
    // rule, so no primary bond type is asserted.
    minPlausibility: 0.3,
  },
]

const toMix = (entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

describe('golden compounds', () => {
  for (const golden of GOLDEN) {
    it(`${golden.name} (${golden.formula})`, () => {
      const result = evaluateMix(toMix(golden.mix))

      expect(result.formula).toBe(golden.formula)
      expect(result.oxidation.netCharge).toBe(0)
      expect(result.warnings.some((w) => w.code === 'charge-imbalance')).toBe(false)

      if (golden.states) {
        const states = Object.fromEntries(
          result.oxidation.assignments.map((assignment) => [assignment.symbol, assignment.state]),
        )
        expect(states).toEqual(golden.states)
      }

      if (golden.primary) {
        expect(result.bonding.primary).toBe(golden.primary)
      }

      if (golden.bondOrder !== undefined) {
        expect(result.bonding.bonds[0].bondOrder.value).toBe(golden.bondOrder)
      }

      expect(result.plausibility.plausibility.value!).toBeGreaterThanOrEqual(
        golden.minPlausibility,
      )

      // Deterministic: the same mix always gives the same evaluation.
      expect(evaluateMix(toMix(golden.mix))).toEqual(result)
    })
  }
})
