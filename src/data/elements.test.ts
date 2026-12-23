import { describe, expect, it } from 'vitest'
import { elementDatasetSchema } from './element'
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
      'isotopes.hasStableIsotope',
      'isotopes.availability',
      'isotopes.mostAbundant',
      'commodity',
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

  it('populates Earth abundance with known values', () => {
    const oxygen = elementsBySymbol.get('O')!
    expect(oxygen.crustAbundancePpm!).toBeGreaterThan(400000)

    const silicon = elementsBySymbol.get('Si')!
    expect(silicon.crustAbundancePpm!).toBeGreaterThan(250000)
    expect(silicon.crustAbundancePpm!).toBeLessThan(320000)

    const gold = elementsBySymbol.get('Au')!
    expect(gold.crustAbundancePpm!).toBeGreaterThan(0.001)
    expect(gold.crustAbundancePpm!).toBeLessThan(0.02)

    // Oxygen and silicon are the two most abundant crustal elements.
    const crust = [...elements]
      .filter((element) => element.crustAbundancePpm !== null)
      .sort((a, b) => b.crustAbundancePpm! - a.crustAbundancePpm!)
    expect(crust.slice(0, 2).map((element) => element.symbol).sort()).toEqual(['O', 'Si'])
  })

  it('gives synthetic elements zero natural abundance', () => {
    for (const element of elements.filter((candidate) => candidate.synthetic)) {
      expect(element.crustAbundancePpm, element.symbol).toBe(0)
      expect(element.oceanAbundancePpm, element.symbol).toBe(0)
      expect(element.atmosphereAbundancePpm, element.symbol).toBe(0)
      expect(element.isotopes.availability, element.symbol).toBe('synthetic-only')
    }
  })

  it('has an explicit confidence for every abundance field', () => {
    for (const element of elements) {
      for (const field of [
        'crustAbundancePpm',
        'oceanAbundancePpm',
        'atmosphereAbundancePpm',
      ] as const) {
        const provenance = element.provenance[field]
        expect(provenance, `${element.symbol}.${field}`).toBeDefined()
        if (element[field] === null) {
          expect(provenance.confidence, `${element.symbol}.${field}`).toBe('unknown')
        } else {
          expect(provenance.confidence, `${element.symbol}.${field}`).not.toBe('unknown')
        }
      }
    }
  })

  it('summarises isotope availability consistently with radioactivity', () => {
    for (const element of elements) {
      expect(element.isotopes.hasStableIsotope, element.symbol).toBe(!element.radioactive)
      expect(['common', 'trace', 'synthetic-only']).toContain(element.isotopes.availability)
      if (element.isotopes.mostAbundant !== null) {
        expect(element.isotopes.mostAbundant, element.symbol).toMatch(/^\d{1,3}[A-Z][a-z]{0,2}$/)
      }
    }
  })

  it('dates every commodity hint', () => {
    const dated = elements.filter((element) => element.commodity !== null)
    expect(dated.length).toBeGreaterThan(0)
    for (const element of dated) {
      expect(element.commodity!.asOf, element.symbol).toBeGreaterThanOrEqual(2000)
      expect(element.commodity!.note.length, element.symbol).toBeGreaterThan(0)
    }
  })

  it('exposes lookup maps', () => {
    expect(elementsByAtomicNumber.get(26)?.symbol).toBe('Fe')
    expect(elementsBySymbol.get('Fe')?.name).toBe('Iron')
  })

  it('carries a dataset version', () => {
    expect(elementDataset.version).toMatch(/^\d+\.\d+\.\d+$/)
  })
})

describe('dataset cross-field consistency', () => {
  const PERIOD_RANGES: Record<number, readonly [number, number]> = {
    1: [1, 2],
    2: [3, 10],
    3: [11, 18],
    4: [19, 36],
    5: [37, 54],
    6: [55, 86],
    7: [87, 118],
  }

  it('assigns periods consistent with atomic-number ranges', () => {
    for (const element of elements) {
      const [min, max] = PERIOD_RANGES[element.period]
      expect(element.atomicNumber, element.symbol).toBeGreaterThanOrEqual(min)
      expect(element.atomicNumber, element.symbol).toBeLessThanOrEqual(max)
    }
  })

  it('keeps block and group consistent', () => {
    for (const element of elements) {
      if (element.symbol === 'He') {
        expect(element.group).toBe(18)
        continue
      }
      if (element.group === null) {
        expect(element.block, element.symbol).toBe('f')
        continue
      }
      switch (element.block) {
        case 's':
          expect([1, 2], element.symbol).toContain(element.group)
          break
        case 'p':
          expect(element.group, element.symbol).toBeGreaterThanOrEqual(13)
          break
        case 'd':
          expect(element.group, element.symbol).toBeGreaterThanOrEqual(3)
          expect(element.group, element.symbol).toBeLessThanOrEqual(12)
          break
        case 'f':
          expect(element.group, element.symbol).toBe(3)
          break
      }
    }
  })

  it('places lanthanides and actinides in their Z ranges', () => {
    for (const element of elements) {
      if (element.category === 'lanthanide') {
        expect(element.atomicNumber, element.symbol).toBeGreaterThanOrEqual(57)
        expect(element.atomicNumber, element.symbol).toBeLessThanOrEqual(71)
      }
      if (element.category === 'actinide') {
        expect(element.atomicNumber, element.symbol).toBeGreaterThanOrEqual(89)
        expect(element.atomicNumber, element.symbol).toBeLessThanOrEqual(103)
      }
    }
    expect(elements.filter((element) => element.atomicNumber >= 57 && element.atomicNumber <= 71)).toHaveLength(15)
    expect(elements.filter((element) => element.atomicNumber >= 89 && element.atomicNumber <= 103)).toHaveLength(15)
  })

  it('keeps noble gases in group 18 and halogens in group 17', () => {
    expect(elementsBySymbol.get('He')?.group).toBe(18)
    for (const element of elements) {
      if (element.category === 'noble-gas') expect(element.group, element.symbol).toBe(18)
      if (element.group === 17) expect(element.category, element.symbol).toBe('halogen')
    }
  })

  it('keeps phase at STP consistent with melting/boiling points when known', () => {
    const STP = 298.15
    for (const element of elements) {
      if (element.phaseAtStp === 'solid' && element.boilingPointK !== null) {
        expect(element.boilingPointK, element.symbol).toBeGreaterThan(STP)
      }
      if (element.phaseAtStp === 'gas' && element.meltingPointK !== null) {
        expect(element.meltingPointK, element.symbol).toBeLessThan(STP)
      }
      if (element.phaseAtStp === 'liquid') {
        if (element.meltingPointK !== null) {
          expect(element.meltingPointK, element.symbol).toBeLessThan(STP)
        }
        if (element.boilingPointK !== null) {
          expect(element.boilingPointK, element.symbol).toBeGreaterThan(STP)
        }
      }
    }
  })

  it('rejects a malformed element added to the real dataset', () => {
    const [first, ...rest] = elements
    const result = elementDatasetSchema.safeParse({
      version: elementDataset.version,
      elements: [{ ...first, atomicMassU: -1 }, ...rest],
    })
    expect(result.success).toBe(false)
  })
})
