import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import { buildSceneGraph } from './graph'
import type { SceneGraph } from './graph'
import { atomInstances, bondRadius, bondSegments, quaternionFromY } from './instancing'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

/** Rotate a vector by a quaternion: v' = v + 2 * cross(q, cross(q, v) + w v). */
function rotate(
  [x, y, z, w]: [number, number, number, number],
  [vx, vy, vz]: [number, number, number],
): [number, number, number] {
  const cx = y * vz - z * vy
  const cy = z * vx - x * vz
  const cz = x * vy - y * vx
  const tx = cx + w * vx
  const ty = cy + w * vy
  const tz = cz + w * vz
  return [vx + 2 * (y * tz - z * ty), vy + 2 * (z * tx - x * tz), vz + 2 * (x * ty - y * tx)]
}

describe('quaternionFromY', () => {
  it('is the identity when the bond already points up', () => {
    expect(quaternionFromY([0, 1, 0])).toEqual([0, 0, 0, 1])
  })

  it('rotates +Y onto the bond direction', () => {
    for (const direction of [
      [1, 0, 0],
      [0, 0, 1],
      [1, 1, 0],
      [0.3, -0.8, 0.5],
    ] as [number, number, number][]) {
      const len = Math.hypot(...direction)
      const rotated = rotate(quaternionFromY(direction), [0, 1, 0])
      expect(rotated[0]).toBeCloseTo(direction[0] / len, 5)
      expect(rotated[1]).toBeCloseTo(direction[1] / len, 5)
      expect(rotated[2]).toBeCloseTo(direction[2] / len, 5)
    }
  })

  it('handles the antiparallel case', () => {
    const rotated = rotate(quaternionFromY([0, -1, 0]), [0, 1, 0])
    expect(rotated[1]).toBeCloseTo(-1, 5)
  })
})

describe('bondSegments', () => {
  it('makes one solid segment per bond', () => {
    const graph = buildSceneGraph(evaluateMix(mix(['H', 2], ['O', 1])))
    expect(bondSegments(graph)).toHaveLength(2)
  })

  it('splits dashed bonds into several segments', () => {
    const graph: SceneGraph = {
      atoms: [
        { id: 'O-0', symbol: 'O', element: {} as never, position: [0, 0, 0], radius: 0.5, oxidationState: null, partialCharge: { value: null, unit: 'e', confidence: 'unknown', source: 'test' } },
        { id: 'H-0', symbol: 'H', element: {} as never, position: [2, 0, 0], radius: 0.3, oxidationState: null, partialCharge: { value: null, unit: 'e', confidence: 'unknown', source: 'test' } },
      ],
      bonds: [{ id: 'b', from: 'H-0', to: 'O-0', order: 1, type: 'coordinate', dashed: true }],
    }
    expect(bondSegments(graph).length).toBeGreaterThan(1)
  })

  it('grows the radius with bond order', () => {
    expect(bondRadius(2)).toBeGreaterThan(bondRadius(1))
    expect(bondRadius(3)).toBe(bondRadius(4))
  })
})

describe('atomInstances', () => {
  it('carries palette colours and display scales', () => {
    const graph = buildSceneGraph(evaluateMix(mix(['H', 2], ['O', 1])))
    const cpk = atomInstances(graph, 'cpk')
    const colorblind = atomInstances(graph, 'colorblind')
    expect(cpk).toHaveLength(3)
    expect(cpk[0].scale).toBeGreaterThan(0)
    expect(cpk.map((atom) => atom.color)).not.toEqual(colorblind.map((atom) => atom.color))
  })
})
