import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import { buildSceneGraph } from './graph'
import type { SceneGraph } from './graph'
import { forceLayout, projectTo2D } from './layout'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const scene = (input: ElementMix): SceneGraph => buildSceneGraph(evaluateMix(input))

function distance(graph: SceneGraph, a: string, b: string): number {
  const from = graph.atoms.find((atom) => atom.id === a)!
  const to = graph.atoms.find((atom) => atom.id === b)!
  return Math.hypot(
    to.position[0] - from.position[0],
    to.position[1] - from.position[1],
    to.position[2] - from.position[2],
  )
}

describe('forceLayout', () => {
  it('spreads water into two comparable O-H bonds with the H atoms apart', () => {
    const water = forceLayout(scene(mix(['H', 2], ['O', 1])))
    const oh1 = distance(water, 'O-0', 'H-0')
    const oh2 = distance(water, 'O-0', 'H-1')
    expect(oh1).toBeCloseTo(oh2, 1)
    expect(oh1).toBeGreaterThan(0)
    expect(distance(water, 'H-0', 'H-1')).toBeGreaterThan(oh1)
  })

  it('spreads methane into four comparable C-H bonds', () => {
    const methane = forceLayout(scene(mix(['C', 1], ['H', 4])))
    const lengths = methane.atoms
      .filter((atom) => atom.symbol === 'H')
      .map((atom) => distance(methane, 'C-0', atom.id))
    const average = lengths.reduce((sum, value) => sum + value, 0) / lengths.length
    for (const value of lengths) {
      expect(value / average).toBeGreaterThan(0.8)
      expect(value / average).toBeLessThan(1.2)
    }
  })

  it('is deterministic for a seed', () => {
    const graph = scene(mix(['Fe', 2], ['O', 3], ['C', 1]))
    expect(forceLayout(graph, { seed: 7 })).toEqual(forceLayout(graph, { seed: 7 }))
  })

  it('does not mutate the input graph', () => {
    const graph = scene(mix(['H', 2], ['O', 1]))
    const before = JSON.stringify(graph)
    forceLayout(graph)
    expect(JSON.stringify(graph)).toBe(before)
  })

  it('keeps a two-atom structure bounded', () => {
    const laidOut = forceLayout(scene(mix(['Fe', 2])))
    const [a, b] = laidOut.atoms
    const distance = Math.hypot(
      b.position[0] - a.position[0],
      b.position[1] - a.position[1],
      b.position[2] - a.position[2],
    )
    expect(distance).toBeGreaterThan(0.5)
    expect(distance).toBeLessThan(10)
  })

  it('lays out 100 atoms in under a second', () => {
    const graph = scene(mix(['H', 100]))
    const start = performance.now()
    const laidOut = forceLayout(graph)
    const elapsed = performance.now() - start
    expect(laidOut.atoms).toHaveLength(100)
    expect(elapsed).toBeLessThan(1000)
  })
})

describe('projectTo2D', () => {
  it('keeps x and y for every atom', () => {
    const graph = forceLayout(scene(mix(['H', 2], ['O', 1])))
    const projected = projectTo2D(graph)
    expect(projected.size).toBe(3)
    const oxygen = graph.atoms.find((atom) => atom.symbol === 'O')!
    expect(projected.get(oxygen.id)).toEqual([oxygen.position[0], oxygen.position[1]])
  })
})
