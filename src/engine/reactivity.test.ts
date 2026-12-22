import { describe, expect, it } from 'vitest'
import { classifyBonds } from './bonding'
import { classifyMaterial } from './material'
import type { ElementMix } from './mix'
import { assignOxidationStates } from './oxidation'
import { analyzeReactivity } from './reactivity'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const analyze = (input: ElementMix) => {
  const oxidation = assignOxidationStates(input)
  const bonding = classifyBonds(input, oxidation.assignments)
  const material = classifyMaterial({ mix: input, oxidation, bonding })
  return analyzeReactivity({ mix: input, oxidation, bonding, material })
}

describe('analyzeReactivity', () => {
  it('flags alkali metal + water as highly reactive and incompatible', () => {
    const result = analyze(mix(['Na', 1], ['H', 2], ['O', 1]))
    expect(result.reactivityIndex.value!).toBeGreaterThanOrEqual(0.9)
    expect(result.incompatibilities.some((hint) => hint.trigger === 'water')).toBe(true)
  })

  it('treats noble gases as inert', () => {
    const result = analyze(mix(['He', 1]))
    expect(result.redox.value).toBe('inert')
    expect(result.acidBase.value).toBe('neutral')
    expect(result.reactivityIndex.value!).toBeLessThan(0.1)
    expect(result.corrosionResistance.value).toBe(1)
  })

  it('gives every hint a source rule and a confidence', () => {
    const result = analyze(mix(['Fe', 2], ['O', 3]))
    for (const hint of [result.redox, result.acidBase]) {
      expect(hint.source.length).toBeGreaterThan(0)
      expect(['measured', 'derived', 'interpolated', 'speculative', 'unknown']).toContain(
        hint.confidence,
      )
    }
    for (const hint of result.incompatibilities) {
      expect(hint.source.length).toBeGreaterThan(0)
      expect(hint.confidence).toBeDefined()
    }
  })

  it('separates acidic, basic and amphoteric character', () => {
    expect(analyze(mix(['H', 1], ['Cl', 1])).acidBase.value).toBe('acidic')
    expect(analyze(mix(['Na', 1], ['O', 1], ['H', 1])).acidBase.value).toBe('basic')
    expect(analyze(mix(['H', 2], ['O', 1])).acidBase.value).toBe('amphoteric')
    expect(analyze(mix(['Na', 1], ['Cl', 1])).acidBase.value).toBe('neutral')
  })

  it('estimates redox, catalysis and corrosion', () => {
    expect(analyze(mix(['F', 2])).redox.value).toMatch(/oxidizer/)
    expect(analyze(mix(['Na', 1])).redox.value).toMatch(/reducer/)
    expect(analyze(mix(['Pt', 1], ['O', 2])).catalyticPotential.value!).toBeGreaterThan(0.5)
    expect(analyze(mix(['Au', 1])).corrosionResistance.value!).toBeGreaterThan(
      analyze(mix(['Na', 1])).corrosionResistance.value!,
    )
  })

  it('warns when a noble gas joins a reactive mix', () => {
    const result = analyze(mix(['Xe', 1], ['F', 4]))
    expect(result.warnings.some((warning) => warning.code === 'noble-gas-reactivity')).toBe(true)
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(analyze(input)).toEqual(analyze(input))
  })
})
