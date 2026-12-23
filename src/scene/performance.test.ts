/**
 * Scene performance budget (EF-32).
 *
 * Two budgets:
 * - per-frame CPU work (graph + instancing) must stay under the 250 ms hard
 *   ceiling from the roadmap,
 * - the force layout is a one-off precompute, budgeted at 1 s.
 *
 * Real time on a mid-range machine is far below either.
 */

import { describe, expect, it } from 'vitest'
import { elements } from '../data/elements'
import { evaluateMix } from '../engine/evaluate'
import { buildSceneGraph } from './graph'
import { atomInstances, bondSegments } from './instancing'
import { forceLayout } from './layout'
import { QUALITY_PRESETS } from './quality'

const FRAME_BUDGET_MS = 250
const LAYOUT_BUDGET_MS = 1000

const eighteenElementMix = () =>
  evaluateMix({
    entries: elements.map((element) => ({ symbol: element.symbol, count: 1 })),
  })

describe('scene performance budget', () => {
  it('keeps the per-frame work of a 118-element mix within 250 ms', () => {
    const evaluation = eighteenElementMix()

    const start = performance.now()
    const graph = buildSceneGraph(evaluation)
    const atoms = atomInstances(graph)
    const bonds = bondSegments(graph)
    const elapsed = performance.now() - start

    expect(atoms).toHaveLength(118)
    expect(bonds.length).toBeGreaterThan(0)
    expect(elapsed).toBeLessThan(FRAME_BUDGET_MS)
  })

  it('lays out a 118-atom structure within the one-off 1 s budget', () => {
    const graph = buildSceneGraph(eighteenElementMix())

    const start = performance.now()
    const laidOut = forceLayout(graph)
    const elapsed = performance.now() - start

    expect(laidOut.atoms).toHaveLength(118)
    expect(elapsed).toBeLessThan(LAYOUT_BUDGET_MS)
  })

  it('caps the rendered instances at the low-quality preset', () => {
    const graph = buildSceneGraph(evaluateMix({ entries: [{ symbol: 'H', count: 400 }] }))
    // Mirrors the slice StructureScene applies for the low preset.
    const capped = {
      atoms: graph.atoms.slice(0, QUALITY_PRESETS.low.maxAtoms),
      bonds: graph.bonds.slice(0, QUALITY_PRESETS.low.maxAtoms),
    }
    expect(capped.atoms.length).toBeLessThan(graph.atoms.length)
    expect(atomInstances(capped)).toHaveLength(QUALITY_PRESETS.low.maxAtoms)
  })
})
