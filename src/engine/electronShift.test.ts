import { describe, expect, it } from 'vitest'
import { classifyBonds } from './bonding'
import { analyzeElectronShifts } from './electronShift'
import type { ElementMix } from './mix'
import { assignOxidationStates } from './oxidation'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const analyze = (input: ElementMix, forced?: Record<string, number>) => {
  const oxidation = assignOxidationStates(input, forced)
  const bonding = classifyBonds(input, oxidation.assignments)
  return { oxidation, result: analyzeElectronShifts({ mix: input, oxidation, bonding }) }
}

describe('analyzeElectronShifts', () => {
  it('represents the negative oxidation states H-, O2- and F-', () => {
    const oxide = analyze(mix(['H', 2], ['O', 1]))
    expect(oxide.result.partialCharges.O).toBeLessThan(0)
    expect(oxide.result.partialCharges.H).toBeGreaterThan(0)

    const hydride = analyze(mix(['Na', 1], ['H', 1]))
    expect(hydride.oxidation.assignments.find((a) => a.symbol === 'H')?.state).toBe(-1)
    expect(hydride.result.partialCharges.H).toBeLessThan(0)

    const fluoride = analyze(mix(['Na', 1], ['F', 1]))
    expect(fluoride.oxidation.assignments.find((a) => a.symbol === 'F')?.state).toBe(-1)
    expect(fluoride.result.partialCharges.F).toBeLessThan(0)
  })

  it('flags a forced positive halide as exotic', () => {
    const { result } = analyze(mix(['Cl', 1], ['O', 2]), { Cl: 3 })
    expect(result.bonds.some((bond) => bond.exotic)).toBe(true)
    expect(result.exoticElements).toContain('Cl')
    expect(result.warnings.length).toBeGreaterThan(0)
    expect(result.warnings[0].code).toBe('exotic-oxidation-state')
    expect(result.warnings[0].severity).toBe('exotic')
    expect(result.warnings[0].changes.length).toBeGreaterThan(0)
  })

  it('conserves charge for arbitrary mixes', () => {
    for (const input of [
      mix(['H', 2], ['O', 1]),
      mix(['Na', 1], ['Cl', 1]),
      mix(['Fe', 2], ['O', 3], ['C', 1]),
      mix(['U', 1], ['F', 6]),
    ]) {
      const { result } = analyze(input)
      expect(result.netCharge).toBeCloseTo(0, 6)
      expect(result.conserved).toBe(true)
    }
  })

  it('keeps shifts inside the bond and is deterministic', () => {
    const input = mix(['H', 2], ['O', 1])
    expect(analyze(input).result).toEqual(analyze(input).result)
    for (const bond of analyze(input).result.bonds) {
      expect(Math.abs(bond.shift)).toBeLessThanOrEqual(bond.bondOrder + 1e-9)
      expect(bond.source.length).toBeGreaterThan(0)
    }
  })
})
