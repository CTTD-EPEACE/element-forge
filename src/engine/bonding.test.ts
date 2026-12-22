import { describe, expect, it } from 'vitest'
import { elementsBySymbol } from '../data/elements'
import {
  bondOrderFromElectrons,
  classifyBondType,
  classifyBonds,
  percentIonicCharacter,
} from './bonding'
import type { ElementMix } from './mix'
import { assignOxidationStates } from './oxidation'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const element = (symbol: string) => elementsBySymbol.get(symbol)!
const bondOf = (result: ReturnType<typeof classifyBonds>, a: string, b: string) =>
  result.bonds.find(
    (bond) =>
      (bond.pair[0] === a && bond.pair[1] === b) ||
      (bond.pair[0] === b && bond.pair[1] === a),
  )

describe('classifyBondType', () => {
  it('follows the metal/nonmetal split and the ΔEN ladder', () => {
    expect(classifyBondType(element('Na'), element('Cl'), 2.23)).toBe('ionic')
    expect(classifyBondType(element('Fe'), element('Fe'), 0)).toBe('metallic')
    expect(classifyBondType(element('H'), element('O'), 1.24)).toBe('polar-covalent')
    expect(classifyBondType(element('C'), element('H'), 0.35)).toBe('covalent')
    expect(classifyBondType(element('H'), element('F'), 1.78)).toBe('polar-covalent')
    expect(classifyBondType(element('Na'), element('Cl'), null)).toBe('ionic')
  })
})

describe('percentIonicCharacter', () => {
  it('grows monotonically with ΔEN and is 0 at 0', () => {
    expect(percentIonicCharacter(0)).toBe(0)
    expect(percentIonicCharacter(1)).toBeLessThan(percentIonicCharacter(2))
    expect(percentIonicCharacter(1.7)).toBeGreaterThan(50)
    expect(percentIonicCharacter(1.7)).toBeLessThan(100)
  })
})

describe('bondOrderFromElectrons', () => {
  it('reproduces the textbook period-2 diatomics', () => {
    expect(bondOrderFromElectrons(2)).toBe(1) // H2 / Li2
    expect(bondOrderFromElectrons(4)).toBe(0) // Be2 / He2
    expect(bondOrderFromElectrons(8)).toBe(2) // C2
    expect(bondOrderFromElectrons(10)).toBe(3) // N2
    expect(bondOrderFromElectrons(12)).toBe(2) // O2
    expect(bondOrderFromElectrons(14)).toBe(1) // F2
    expect(bondOrderFromElectrons(16)).toBe(0) // Ne2
  })

  it('goes negative only when electrons exceed every orbital', () => {
    expect(bondOrderFromElectrons(17)).toBe(-0.5)
    expect(bondOrderFromElectrons(18)).toBe(-1)
  })
})

describe('classifyBonds', () => {
  it('classifies NaCl as ionic with high ionic character', () => {
    const result = classifyBonds(mix(['Na', 1], ['Cl', 1]))
    const bond = bondOf(result, 'Na', 'Cl')!
    expect(bond.type).toBe('ionic')
    expect(bond.ionicCharacter.value).toBeGreaterThan(50)
    expect(result.primary).toBe('ionic')
  })

  it('classifies water H-O as polar covalent with a hydrogen secondary bond', () => {
    const bond = bondOf(classifyBonds(mix(['H', 2], ['O', 1])), 'H', 'O')!
    expect(bond.type).toBe('polar-covalent')
    expect(bond.secondaryTypes).toContain('hydrogen')
  })

  it('includes a self-pair only when the element appears twice', () => {
    expect(classifyBonds(mix(['O', 1])).bonds).toHaveLength(0)
    const o2 = classifyBonds(mix(['O', 2]))
    expect(o2.bonds).toHaveLength(1)
    expect(o2.bonds[0].pair).toEqual(['O', 'O'])
    expect(o2.bonds[0].bondOrder.value).toBe(2)
  })

  it('estimates N2 triple and F2 single bonds', () => {
    expect(classifyBonds(mix(['N', 2])).bonds[0].bondOrder.value).toBe(3)
    expect(classifyBonds(mix(['F', 2])).bonds[0].bondOrder.value).toBe(1)
  })

  it('warns for noble-gas pairs instead of rejecting them', () => {
    const result = classifyBonds(mix(['Ne', 2]))
    expect(result.bonds).toHaveLength(1)
    expect(result.warnings.some((w) => w.code === 'noble-gas-reactivity')).toBe(true)
  })

  it('reports negative bond order for exotic electron-rich states', () => {
    const input = mix(['Ne', 2])
    const oxidation = assignOxidationStates(input, { Ne: -1 })
    const result = classifyBonds(input, oxidation.assignments)
    expect(result.bonds[0].bondOrder.value).toBeLessThan(0)
    expect(result.warnings.some((w) => w.code === 'negative-bond-order')).toBe(true)
  })

  it('never drops a bond because data is missing', () => {
    const result = classifyBonds(mix(['Fe', 1], ['C', 1]))
    expect(result.bonds).toHaveLength(1)
    expect(result.bonds[0].lengthPm.value).not.toBeNull()
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(classifyBonds(input)).toEqual(classifyBonds(input))
  })

  it('scales to many distinct elements without caps', () => {
    const all = [...elementsBySymbol.values()].map((e): [string, number] => [e.symbol, 1])
    const result = classifyBonds(mix(...all))
    // 118 elements: 118 self-pairs are skipped (count 1) + 118*117/2 pairs.
    expect(result.bonds).toHaveLength((118 * 117) / 2)
  })
})
