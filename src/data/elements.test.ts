import { describe, expect, it } from 'vitest'
import { elementDataset, elements, elementsByAtomicNumber, elementsBySymbol } from './elements'

describe('element dataset', () => {
  it('contains all 118 elements with unique numbers and symbols', () => {
    expect(elements).toHaveLength(118)
    expect(new Set(elements.map((element) => element.atomicNumber)).size).toBe(118)
    expect(new Set(elements.map((element) => element.symbol)).size).toBe(118)
  })

  it('has contiguous atomic numbers 1..118', () => {
    expect(elements.map((element) => element.atomicNumber)).toEqual(
      Array.from({ length: 118 }, (_, index) => index + 1),
    )
  })

  it('has provenance for every required field', () => {
    const required = [
      'atomicNumber',
      'symbol',
      'name',
      'atomicMassU',
      'category',
      'block',
      'group',
      'period',
      'electronConfiguration',
      'valenceElectrons',
      'electronegativityPauling',
      'ionizationEnergiesEv',
      'electronAffinityEv',
      'covalentRadiusPm',
      'vanDerWaalsRadiusPm',
      'oxidationStates',
      'phaseAtStp',
      'meltingPointK',
      'boilingPointK',
      'densityGcm3',
      'occursNaturally',
      'crustAbundancePpm',
      'oceanAbundancePpm',
      'atmosphereAbundancePpm',
      'radioactive',
      'synthetic',
      'cpkColor',
      'hazards',
    ]
    for (const element of elements) {
      for (const field of required) {
        expect(element.provenance[field], `${element.symbol}.${field}`).toBeDefined()
      }
    }
  })

  it('keeps negative oxidation states where known', () => {
    expect(elementsBySymbol.get('H')?.oxidationStates.some((state) => state.value === -1)).toBe(true)
    expect(elementsBySymbol.get('O')?.oxidationStates.some((state) => state.value === -2)).toBe(true)
    expect(elementsBySymbol.get('Cl')?.oxidationStates.some((state) => state.value === -1)).toBe(true)
  })

  it('flags synthetic elements as not naturally occurring', () => {
    for (const symbol of ['Tc', 'Pm', 'Og']) {
      const element = elementsBySymbol.get(symbol)
      expect(element?.synthetic, symbol).toBe(true)
      expect(element?.occursNaturally, symbol).toBe(false)
    }
    expect(elementsBySymbol.get('Fe')?.synthetic).toBe(false)
  })

  it('marks radioactive elements', () => {
    expect(elementsBySymbol.get('U')?.radioactive).toBe(true)
    expect(elementsBySymbol.get('Fe')?.radioactive).toBe(false)
  })

  it('leaves Earth abundance unknown until EF-63', () => {
    expect(elements.every((element) => element.crustAbundancePpm === null)).toBe(true)
  })

  it('exposes lookup maps', () => {
    expect(elementsByAtomicNumber.get(26)?.symbol).toBe('Fe')
    expect(elementsBySymbol.get('Fe')?.name).toBe('Iron')
  })

  it('carries a dataset version', () => {
    expect(elementDataset.version).toMatch(/^\d+\.\d+\.\d+$/)
  })
})
