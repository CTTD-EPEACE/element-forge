import { describe, expect, it } from 'vitest'
import { classifyBonds } from './bonding'
import { classifyElectronic } from './electronic'
import { classifyMaterial, type MaterialConditions } from './material'
import type { ElementMix } from './mix'
import { assignOxidationStates } from './oxidation'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const classify = (input: ElementMix, conditions?: MaterialConditions) => {
  const oxidation = assignOxidationStates(input)
  const bonding = classifyBonds(input, oxidation.assignments)
  const material = classifyMaterial({ mix: input, oxidation, bonding, conditions })
  return classifyElectronic({ mix: input, bonding, material })
}

describe('classifyElectronic', () => {
  it('classifies copper as a conductor and table salt as an insulator', () => {
    expect(classify(mix(['Cu', 1])).conductivity.value).toBe('conductor')
    expect(classify(mix(['Na', 1], ['Cl', 1])).conductivity.value).toBe('insulator')
    expect(classify(mix(['Si', 1])).conductivity.value).toBe('semiconductor')
  })

  it('marks noble gases as diamagnetic', () => {
    expect(classify(mix(['He', 1])).magnetism.value).toBe('diamagnetic')
    expect(classify(mix(['Ne', 1])).magnetism.value).toBe('diamagnetic')
    expect(classify(mix(['He', 1], ['Ne', 1])).magnetism.value).toBe('diamagnetic')
  })

  it('recognises ferromagnets, antiferromagnets and the oxygen triplet', () => {
    expect(classify(mix(['Fe', 1])).magnetism.value).toBe('ferromagnetic')
    expect(classify(mix(['Cr', 1])).magnetism.value).toBe('antiferromagnetic')
    expect(classify(mix(['O', 2])).magnetism.value).toBe('paramagnetic')
    expect(classify(mix(['H', 2], ['O', 1])).magnetism.value).toBe('diamagnetic')
  })

  it('orders band gaps conductor < semiconductor < insulator', () => {
    const conductor = classify(mix(['Cu', 1])).bandGapEv.value!
    const semiconductor = classify(mix(['Si', 1])).bandGapEv.value!
    const insulator = classify(mix(['Na', 1], ['Cl', 1])).bandGapEv.value!
    expect(conductor).toBe(0)
    expect(semiconductor).toBeGreaterThan(0)
    expect(insulator).toBeGreaterThan(semiconductor)
  })

  it('derives the absorption edge from the gap only for non-conductors', () => {
    expect(classify(mix(['Na', 1], ['Cl', 1])).absorptionEdgeNm.value).toBeGreaterThan(0)
    expect(classify(mix(['Cu', 1])).absorptionEdgeNm.value).toBeNull()
  })

  it('gives colour as a name and a hex hint', () => {
    for (const input of [mix(['Fe', 1]), mix(['Na', 1], ['Cl', 1]), mix(['Si', 1], ['O', 2])]) {
      const { color } = classify(input)
      expect(color.name.length).toBeGreaterThan(0)
      expect(color.hex).toMatch(/^#[0-9a-f]{6}$/)
      expect(color.source.length).toBeGreaterThan(0)
    }
  })

  it('estimates transparency from phase and class', () => {
    expect(classify(mix(['He', 1])).transparency.value).toBe('transparent')
    expect(classify(mix(['Fe', 1])).transparency.value).toBe('opaque')
    expect(classify(mix(['Fe', 1]), { temperatureK: 12_000 }).transparency.value).toBe('unknown')
  })

  it('does not give a refractive index for a conductor', () => {
    expect(classify(mix(['Cu', 1])).refractiveIndex.value).toBeNull()
    expect(classify(mix(['Na', 1], ['Cl', 1])).refractiveIndex.value).toBeGreaterThan(1)
    expect(classify(mix(['He', 1])).refractiveIndex.value).toBeCloseTo(1, 2)
  })

  it('gives fluorescence and piezoelectric hints', () => {
    expect(classify(mix(['Fe', 1])).fluorescence.value).toBe('unlikely')
    expect(classify(mix(['Eu', 2], ['O', 3])).fluorescence.value).toBe('likely')
    expect(classify(mix(['Fe', 1])).piezoelectric.value).toBe('unlikely')
    expect(classify(mix(['Si', 1], ['O', 2])).piezoelectric.value).toBe('possible')
  })

  it('never crashes on an empty mix', () => {
    const result = classify(mix())
    expect(result.conductivity.value).toBe('unknown')
    expect(result.magnetism.value).toBe('unknown')
    expect(result.bandGapEv.value).toBeNull()
    expect(result.warnings.some((warning) => warning.code === 'missing-property')).toBe(true)
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(classify(input)).toEqual(classify(input))
  })
})
