import { describe, expect, it } from 'vitest'
import { classifyBonds } from './bonding'
import type { ElementMix } from './mix'
import { assignOxidationStates } from './oxidation'
import { analyzeStructure } from './structure'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const analyze = (input: ElementMix) => {
  const oxidation = assignOxidationStates(input)
  const bonding = classifyBonds(input, oxidation.assignments)
  return analyzeStructure({ mix: input, oxidation, bonding })
}

describe('analyzeStructure', () => {
  it('places water as a bent sp3 molecule', () => {
    const { geometry } = analyze(mix(['H', 2], ['O', 1]))
    expect(geometry.vsepr).toBe('tetrahedral')
    expect(geometry.shape).toBe('bent')
    expect(geometry.hybridisation).toBe('sp3')
    expect(geometry.lonePairs).toBe(2)
    expect(geometry.idealAngleDeg).toBe(109.5)
  })

  it('places methane as tetrahedral and ammonia as trigonal pyramidal', () => {
    expect(analyze(mix(['C', 1], ['H', 4])).geometry.shape).toBe('tetrahedral')
    expect(analyze(mix(['N', 1], ['H', 3])).geometry.shape).toBe('trigonal-pyramidal')
  })

  it('places CO2 as linear', () => {
    expect(analyze(mix(['C', 1], ['O', 2])).geometry.shape).toBe('linear')
  })

  it('treats diatomics as linear', () => {
    for (const input of [mix(['Na', 1], ['Cl', 1]), mix(['N', 2]), mix(['H', 1], ['F', 1])]) {
      expect(analyze(input).geometry.shape).toBe('linear')
    }
  })

  it('reports bond length and coordination metrics', () => {
    const { metrics } = analyze(mix(['H', 2], ['O', 1]))
    expect(metrics.averageBondLengthPm.value!).toBeGreaterThan(0)
    expect(metrics.coordinationNumber.value).toBe(2)
    expect(metrics.bondsPerAtom.value!).toBeGreaterThan(0)
  })

  it('degrades to unknown for a single atom', () => {
    const result = analyze(mix(['Fe', 1]))
    expect(result.geometry.shape).toBe('unknown')
    expect(result.geometry.confidence).toBe('unknown')
    expect(result.metrics.averageBondLengthPm.value).toBeNull()
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(analyze(input)).toEqual(analyze(input))
  })

  it('guesses the lattice from the periodic position', () => {
    expect(analyze(mix(['Fe', 1])).lattice.value).toBe('bcc')
    expect(analyze(mix(['Cu', 1])).lattice.value).toBe('fcc')
    expect(analyze(mix(['Mg', 1])).lattice.value).toBe('hcp')
  })

  it('guesses rock-salt for a 1:1 metal halide', () => {
    expect(analyze(mix(['Na', 1], ['Cl', 1])).lattice.value).toBe('rock-salt')
  })
})
