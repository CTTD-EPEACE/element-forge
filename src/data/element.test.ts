import { describe, expect, it } from 'vitest'
import { elementDatasetSchema, elementSchema } from './element'

const hydrogen = {
  atomicNumber: 1,
  symbol: 'H',
  name: 'Hydrogen',
  atomicMassU: 1.008,
  category: 'nonmetal',
  block: 's',
  group: 1,
  period: 1,
  electronConfiguration: '1s1',
  valenceElectrons: 1,
  electronegativityPauling: 2.2,
  ionizationEnergiesEv: [13.598],
  electronAffinityEv: 0.754,
  covalentRadiusPm: 31,
  vanDerWaalsRadiusPm: 120,
  oxidationStates: [
    { value: -1, occurrence: 'common' },
    { value: 1, occurrence: 'common' },
  ],
  phaseAtStp: 'gas',
  meltingPointK: 13.99,
  boilingPointK: 20.27,
  densityGcm3: 0.00008988,
  occursNaturally: true,
  crustAbundancePpm: 1400,
  oceanAbundancePpm: 108000,
  atmosphereAbundancePpm: 0.5,
  radioactive: false,
  synthetic: false,
  isotopes: { hasStableIsotope: true, availability: 'common', mostAbundant: '1H' },
  commodity: null,
  cpkColor: '#ffffff',
  hazards: ['flammable'],
  provenance: {
    atomicMassU: { source: 'CIAAW 2021', confidence: 'measured' },
    crustAbundancePpm: { source: 'periodic trend (row 1)', confidence: 'interpolated' },
  },
}

const oxygen = {
  ...hydrogen,
  atomicNumber: 8,
  symbol: 'O',
  name: 'Oxygen',
  atomicMassU: 15.999,
  category: 'nonmetal',
  group: 16,
  period: 2,
  electronConfiguration: '[He] 2s2 2p4',
  valenceElectrons: 6,
  electronegativityPauling: 3.44,
  ionizationEnergiesEv: [13.618, 35.121],
  electronAffinityEv: 1.461,
  covalentRadiusPm: 66,
  vanDerWaalsRadiusPm: 152,
  oxidationStates: [
    { value: -2, occurrence: 'common' },
    { value: -1, occurrence: 'uncommon' },
    { value: 2, occurrence: 'uncommon' },
  ],
  meltingPointK: 54.36,
  boilingPointK: 90.2,
  densityGcm3: 0.001429,
  crustAbundancePpm: 461000,
  oceanAbundancePpm: 857000,
  atmosphereAbundancePpm: 209500,
  cpkColor: '#ff0d0d',
  hazards: ['oxidizer'],
}

describe('element schema', () => {
  it('accepts a valid element with negative oxidation states', () => {
    const result = elementSchema.safeParse(hydrogen)
    expect(result.success).toBe(true)
  })

  it('allows a null group for f-block elements', () => {
    const lanthanum = {
      ...hydrogen,
      atomicNumber: 57,
      symbol: 'La',
      name: 'Lanthanum',
      category: 'lanthanide',
      block: 'f',
      group: null,
      period: 6,
    }
    expect(elementSchema.safeParse(lanthanum).success).toBe(true)
  })

  it('rejects unknown fields (strict object)', () => {
    const result = elementSchema.safeParse({ ...hydrogen, typoField: 1 })
    expect(result.success).toBe(false)
  })

  it('rejects a malformed symbol', () => {
    expect(elementSchema.safeParse({ ...hydrogen, symbol: 'h1' }).success).toBe(false)
  })

  it('rejects an oxidation state outside the allowed range', () => {
    const result = elementSchema.safeParse({
      ...hydrogen,
      oxidationStates: [{ value: -9, occurrence: 'exotic' }],
    })
    expect(result.success).toBe(false)
  })

  it('allows unknown ionization energies as null', () => {
    expect(elementSchema.safeParse({ ...hydrogen, ionizationEnergiesEv: null }).success).toBe(true)
  })

  it('rejects a non-null-able negative radius', () => {
    expect(elementSchema.safeParse({ ...hydrogen, covalentRadiusPm: -1 }).success).toBe(false)
  })

  it('rejects an invalid provenance URL', () => {
    const result = elementSchema.safeParse({
      ...hydrogen,
      provenance: { atomicMassU: { source: 'x', url: 'not-a-url', confidence: 'measured' } },
    })
    expect(result.success).toBe(false)
  })

  it('requires a well-formed most-abundant isotope', () => {
    expect(
      elementSchema.safeParse({
        ...hydrogen,
        isotopes: { ...hydrogen.isotopes, mostAbundant: 'H' },
      }).success,
    ).toBe(false)
    expect(elementSchema.safeParse(hydrogen).success).toBe(true)
  })

  it('accepts a dated commodity hint and rejects one without a date', () => {
    const dated = {
      ...hydrogen,
      commodity: { availability: 'abundant', note: 'Made at scale.', asOf: 2024 },
    }
    expect(elementSchema.safeParse(dated).success).toBe(true)
    const undated = { ...hydrogen, commodity: { availability: 'abundant', note: 'Made at scale.' } }
    expect(elementSchema.safeParse(undated).success).toBe(false)
  })
})

describe('element dataset schema', () => {
  it('accepts a dataset with unique elements', () => {
    const result = elementDatasetSchema.safeParse({
      version: '0.1.0',
      generatedAt: '2026-12-22',
      elements: [hydrogen, oxygen],
    })
    expect(result.success).toBe(true)
  })

  it('rejects duplicate atomic numbers', () => {
    const result = elementDatasetSchema.safeParse({
      version: '0.1.0',
      elements: [hydrogen, { ...oxygen, atomicNumber: 1, symbol: 'X' }],
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.message.includes('Duplicate atomic number'))).toBe(true)
    }
  })

  it('rejects duplicate symbols', () => {
    const result = elementDatasetSchema.safeParse({
      version: '0.1.0',
      elements: [hydrogen, { ...oxygen, symbol: 'H' }],
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.message.includes('Duplicate element symbol'))).toBe(true)
    }
  })

  it('rejects an empty dataset', () => {
    expect(elementDatasetSchema.safeParse({ version: '0.1.0', elements: [] }).success).toBe(false)
  })
})
