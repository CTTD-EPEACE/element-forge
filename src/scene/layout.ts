/**
 * Force-directed 3D molecular layout (EF-27).
 *
 * A small deterministic spring-embedder:
 *
 * - repulsion between every atom pair (inverse square), plus a hard collision
 *   push when spheres overlap,
 * - springs along bonds with a rest length scaled from the two display radii,
 * - weak gravity towards the origin so nothing drifts,
 * - a cooling schedule (the step shrinks each iteration) with velocity damping.
 *
 * The seed only perturbs the initial positions by a hair, so the same graph and
 * seed always give the same coordinates. The 2D projection helper is reused by
 * the SVG fallback (EF-33).
 */

import { mulberry32 } from '../engine/generator'
import type { SceneGraph, Vec3 } from './graph'

export interface LayoutOptions {
  seed?: number
  iterations?: number
  /** Bond rest length as a multiple of the two display radii. */
  restScale?: number
  repulsion?: number
  springStrength?: number
  gravity?: number
  damping?: number
}

export const DEFAULT_LAYOUT: Required<LayoutOptions> = {
  seed: 1,
  iterations: 180,
  restScale: 1.6,
  repulsion: 2.5,
  springStrength: 0.6,
  gravity: 0.02,
  damping: 0.85,
}

/** Relax the graph's positions. Returns a new graph; the input is untouched. */
export function forceLayout(graph: SceneGraph, options: LayoutOptions = {}): SceneGraph {
  const config = { ...DEFAULT_LAYOUT, ...options }
  const count = graph.atoms.length
  if (count <= 1) return graph

  const random = mulberry32(config.seed)
  const positions: Vec3[] = graph.atoms.map((atom) => [
    atom.position[0] + (random() - 0.5) * 1e-3,
    atom.position[1] + (random() - 0.5) * 1e-3,
    atom.position[2] + (random() - 0.5) * 1e-3,
  ])
  const velocities: Vec3[] = graph.atoms.map(() => [0, 0, 0])
  const radii = graph.atoms.map((atom) => atom.radius)
  const index = new Map(graph.atoms.map((atom, i) => [atom.id, i]))

  const springs = graph.bonds.flatMap((bond) => {
    const a = index.get(bond.from)
    const b = index.get(bond.to)
    return a === undefined || b === undefined ? [] : [{ a, b, order: bond.order }]
  })

  // Large structures get fewer relaxation steps: this is a one-off precompute,
  // but it still runs on the UI thread.
  const iterations = count > 200 ? 30 : count > 100 ? 60 : config.iterations

  for (let step = 0; step < iterations; step++) {
    const forces: Vec3[] = positions.map(() => [0, 0, 0])

    // Pairwise repulsion + collision.
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        let dx = positions[j][0] - positions[i][0]
        let dy = positions[j][1] - positions[i][1]
        let dz = positions[j][2] - positions[i][2]
        let distance = Math.hypot(dx, dy, dz)
        if (distance < 1e-4) {
          dx = 1e-3
          dy = 1e-3
          dz = 1e-3
          distance = Math.hypot(dx, dy, dz)
        }
        const minDistance = radii[i] + radii[j]
        const strength = Math.min(
          // Cap the pair force: coincident atoms must not explode the layout.
          25,
          config.repulsion / (distance * distance) +
            (distance < minDistance ? (minDistance - distance) * 4 : 0),
        )
        const nx = dx / distance
        const ny = dy / distance
        const nz = dz / distance

        forces[i][0] -= nx * strength
        forces[i][1] -= ny * strength
        forces[i][2] -= nz * strength
        forces[j][0] += nx * strength
        forces[j][1] += ny * strength
        forces[j][2] += nz * strength
      }
    }

    // Springs along bonds.
    for (const { a, b, order } of springs) {
      const dx = positions[b][0] - positions[a][0]
      const dy = positions[b][1] - positions[a][1]
      const dz = positions[b][2] - positions[a][2]
      const distance = Math.max(1e-4, Math.hypot(dx, dy, dz))
      const rest = (radii[a] + radii[b]) * config.restScale
      const strength =
        (distance - rest) * config.springStrength * (1 + 0.2 * Math.max(0, order - 1))
      const nx = dx / distance
      const ny = dy / distance
      const nz = dz / distance

      forces[a][0] += nx * strength
      forces[a][1] += ny * strength
      forces[a][2] += nz * strength
      forces[b][0] -= nx * strength
      forces[b][1] -= ny * strength
      forces[b][2] -= nz * strength
    }

    // Gravity towards the origin.
    for (let i = 0; i < count; i++) {
      forces[i][0] -= positions[i][0] * config.gravity
      forces[i][1] -= positions[i][1] * config.gravity
      forces[i][2] -= positions[i][2] * config.gravity
    }

    // Integrate with a cooling schedule.
    const cooling = 0.1 * (1 - step / iterations) + 0.01
    for (let i = 0; i < count; i++) {
      for (let axis = 0; axis < 3; axis++) {
        velocities[i][axis] =
          (velocities[i][axis] + forces[i][axis] * cooling) * config.damping
        positions[i][axis] += velocities[i][axis] * cooling
      }
    }
  }

  return {
    atoms: graph.atoms.map((atom, i) => ({ ...atom, position: positions[i] })),
    bonds: graph.bonds,
  }
}

/** Drop the z coordinate - the first step of a 2D projection (EF-33). */
export function projectTo2D(graph: SceneGraph): Map<string, [number, number]> {
  return new Map(
    graph.atoms.map((atom) => [atom.id, [atom.position[0], atom.position[1]] as [number, number]]),
  )
}
