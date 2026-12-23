import { describe, expect, it } from 'vitest'
import { elementsBySymbol } from '../data/elements'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import { buildSceneGraph, displayRadius, fibonacciSphere } from './graph'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const graph = (input: ElementMix, options?: { maxAtoms?: number }) =>
  buildSceneGraph(evaluateMix(input), options)

describe('buildSceneGraph', () => {
  it('places oxygen at the centre of water with two O-H bonds', () => {
    const result = graph(mix(['H', 2], ['O', 1]))
    expect(result.atoms).toHaveLength(3)
    const oxygen = result.atoms.find((atom) => atom.symbol === 'O')!
    expect(oxygen.oxidationState).toBe(-2)
    expect(result.bonds).toHaveLength(2)
    for (const bond of result.bonds) {
      expect([bond.from, bond.to]).toContain(oxygen.id)
    }
  })

  it('bonds all four hydrogens to carbon in methane', () => {
    const result = graph(mix(['C', 1], ['H', 4]))
    const carbon = result.atoms.find((atom) => atom.symbol === 'C')!
    expect(result.bonds).toHaveLength(4)
    expect(result.bonds.every((bond) => bond.from === carbon.id || bond.to === carbon.id)).toBe(true)
  })

  it('keeps the O2 double bond and the NaCl single bond', () => {
    const oxygen = graph(mix(['O', 2]))
    expect(oxygen.atoms).toHaveLength(2)
    expect(oxygen.bonds).toHaveLength(1)
    expect(oxygen.bonds[0].order).toBe(2)

    const salt = graph(mix(['Na', 1], ['Cl', 1]))
    expect(salt.atoms).toHaveLength(2)
    expect(salt.bonds).toHaveLength(1)
  })

  it('caps the atom count deterministically', () => {
    expect(graph(mix(['Fe', 10]), { maxAtoms: 4 }).atoms).toHaveLength(4)
    expect(graph(mix(['Fe', 10]), { maxAtoms: 4 })).toEqual(
      graph(mix(['Fe', 10]), { maxAtoms: 4 }),
    )
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(graph(input)).toEqual(graph(input))
  })
})

describe('displayRadius', () => {
  it('stays in range and grows with the atomic radius', () => {
    const hydrogen = displayRadius(elementsBySymbol.get('H')!)
    const iron = displayRadius(elementsBySymbol.get('Fe')!)
    expect(hydrogen).toBeGreaterThanOrEqual(0.25)
    expect(iron).toBeLessThanOrEqual(0.9)
    expect(iron).toBeGreaterThan(hydrogen)
  })
})

describe('fibonacciSphere', () => {
  it('is deterministic and lies on the sphere', () => {
    const point = fibonacciSphere(3, 10, 5)
    expect(fibonacciSphere(3, 10, 5)).toEqual(point)
    expect(Math.hypot(...point)).toBeCloseTo(5, 5)
  })

  it('puts a single point on the sphere', () => {
    const point = fibonacciSphere(0, 1, 5)
    expect(point).toEqual([5, 0, 0])
    expect(Math.hypot(...point)).toBeCloseTo(5, 5)
  })
})
