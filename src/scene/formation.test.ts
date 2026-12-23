import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import { formationFrame, frameGraph, moodForEnthalpy } from './formation'
import { buildSceneGraph } from './graph'
import { forceLayout } from './layout'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const graph = () =>
  forceLayout(buildSceneGraph(evaluateMix(mix(['H', 2], ['O', 1]))), { seed: 1 })

describe('moodForEnthalpy', () => {
  it('maps the sign of ΔH', () => {
    expect(moodForEnthalpy(-100)).toBe('exothermic')
    expect(moodForEnthalpy(100)).toBe('endothermic')
    expect(moodForEnthalpy(0)).toBe('neutral')
    expect(moodForEnthalpy(null)).toBe('neutral')
  })
})

describe('formationFrame', () => {
  it('starts collapsed at the origin and ends fully formed', () => {
    const scene = graph()
    const start = formationFrame(scene, 0, { origin: [0, -3, 0] })
    expect(start.visibleBonds).toBe(0)
    for (const position of start.atomPositions.values()) {
      expect(position).toEqual([0, -3, 0])
    }

    const end = formationFrame(scene, 1)
    expect(end.visibleBonds).toBe(scene.bonds.length)
    for (const atom of scene.atoms) {
      const position = end.atomPositions.get(atom.id)!
      for (let axis = 0; axis < 3; axis++) {
        expect(position[axis]).toBeCloseTo(atom.position[axis], 6)
      }
    }
  })

  it('forms bonds monotonically', () => {
    const scene = graph()
    let previous = -1
    for (let progress = 0; progress <= 1; progress += 0.05) {
      const visible = formationFrame(scene, progress).visibleBonds
      expect(visible).toBeGreaterThanOrEqual(previous)
      previous = visible
    }
  })

  it('is deterministic', () => {
    const scene = graph()
    expect(formationFrame(scene, 0.42, { enthalpyKjMol: -50 })).toEqual(
      formationFrame(scene, 0.42, { enthalpyKjMol: -50 }),
    )
  })

  it('clamps progress outside 0..1', () => {
    const scene = graph()
    expect(formationFrame(scene, -1).progress).toBe(0)
    expect(formationFrame(scene, 2).progress).toBe(1)
  })
})

describe('frameGraph', () => {
  it('uses interpolated positions and only formed bonds', () => {
    const scene = graph()
    const frame = formationFrame(scene, 0.5)
    const visible = frameGraph(scene, frame)
    expect(visible.bonds).toHaveLength(frame.visibleBonds)
    expect(visible.atoms[0].position).toEqual(frame.atomPositions.get(scene.atoms[0].id))
  })
})
