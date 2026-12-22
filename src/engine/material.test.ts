import { describe, expect, it } from 'vitest'
import { classifyBonds } from './bonding'
import { classifyMaterial, type MaterialConditions } from './material'
import type { ElementMix } from './mix'
import { assignOxidationStates } from './oxidation'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const classify = (input: ElementMix, conditions?: MaterialConditions) => {
  const oxidation = assignOxidationStates(input)
  const bonding = classifyBonds(input, oxidation.assignments)
  return classifyMaterial({ mix: input, oxidation, bonding, conditions })
}

describe('classifyMaterial', () => {
  it('classifies iron as a metal', () => {
    const result = classify(mix(['Fe', 1]))
    expect(result.materialClass.value).toBe('metal')
    expect(result.materialClass.confidence).toBe('derived')
    expect(result.rules.some((rule) => rule.id === 'metal-element')).toBe(true)
  })

  it('classifies table salt as a salt', () => {
    expect(classify(mix(['Na', 1], ['Cl', 1])).materialClass.value).toBe('salt')
  })

  it('classifies silica as a ceramic', () => {
    const result = classify(mix(['Si', 1], ['O', 2]))
    expect(result.materialClass.value).toBe('ceramic')
    expect(result.rules.some((rule) => rule.id === 'silica-network')).toBe(true)
  })

  it('classifies noble gases as inert gases', () => {
    expect(classify(mix(['He', 1])).materialClass.value).toBe('inert-gas')
    expect(classify(mix(['He', 1], ['Ne', 1])).materialClass.value).toBe('inert-gas')
  })

  it('separates alloys from intermetallics', () => {
    expect(classify(mix(['Fe', 1], ['Ni', 1])).materialClass.value).toBe('alloy')
    expect(classify(mix(['Na', 1], ['Au', 1])).materialClass.value).toBe('intermetallic')
  })

  it('classifies acids and bases', () => {
    expect(classify(mix(['H', 1], ['Cl', 1])).materialClass.value).toBe('acid')
    expect(classify(mix(['Na', 1], ['O', 1], ['H', 1])).materialClass.value).toBe('base')
    expect(classify(mix(['Na', 1], ['H', 1])).materialClass.value).toBe('base')
  })

  it('classifies boron oxide as a glass former and GaAs as a semiconductor', () => {
    expect(classify(mix(['B', 2], ['O', 3])).materialClass.value).toBe('glass-former')
    expect(classify(mix(['Ga', 1], ['As', 1])).materialClass.value).toBe('semiconductor')
  })

  it('reports confidence and the rules that fired for every class', () => {
    const result = classify(mix(['Mg', 1], ['O', 1]))
    expect(result.materialClass.value).toBe('ceramic')
    expect(result.materialClass.confidence).toBe('speculative')
    expect(result.materialClass.source.length).toBeGreaterThan(0)
    expect(result.rules.length).toBeGreaterThan(0)
    expect(result.rules[0].weight).toBeGreaterThanOrEqual(result.rules.at(-1)!.weight)
  })

  it('estimates phase at the requested conditions', () => {
    expect(classify(mix(['Na', 1], ['Cl', 1])).phase.value).toBe('solid')
    expect(classify(mix(['Na', 1], ['Cl', 1]), { temperatureK: 1300 }).phase.value).toBe('liquid')
    expect(classify(mix(['Na', 1], ['Cl', 1]), { temperatureK: 2000 }).phase.value).toBe('gas')
    expect(classify(mix(['Na', 1], ['Cl', 1]), { temperatureK: 12_000 }).phase.value).toBe('plasma')
    expect(classify(mix(['H', 2], ['O', 1])).phase.value).toBe('liquid')
    expect(classify(mix(['He', 1])).phase.value).toBe('gas')
  })

  it('estimates density and hardness', () => {
    const iron = classify(mix(['Fe', 1]))
    expect(iron.densityGcm3.value).toBeCloseTo(7.874, 2)
    expect(iron.hardnessMohs.value).toBeGreaterThan(0)

    const salt = classify(mix(['Na', 1], ['Cl', 1]))
    expect(salt.densityGcm3.value).toBeGreaterThan(1)
    expect(salt.densityGcm3.value).toBeLessThan(4)
    expect(salt.hardnessMohs.value).toBeGreaterThan(0)

    expect(classify(mix(['He', 1])).hardnessMohs.value).toBeNull()
  })

  it('falls back to unknown with the nearest analog', () => {
    const result = classify(mix(['H', 1], ['He', 1]))
    expect(result.materialClass.value).toBe('unknown')
    expect(result.materialClass.confidence).toBe('unknown')
    expect(result.nearestAnalog).toBe('inert-gas')
    expect(result.materialClass.note).toContain('nearest analog')
  })

  it('never crashes on an empty mix', () => {
    const result = classify(mix())
    expect(result.materialClass.value).toBe('unknown')
    expect(result.nearestAnalog).toBeNull()
    expect(result.phase.value).toBe('unknown')
    expect(result.densityGcm3.value).toBeNull()
    expect(result.hardnessMohs.value).toBeNull()
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(classify(input)).toEqual(classify(input))
  })
})
