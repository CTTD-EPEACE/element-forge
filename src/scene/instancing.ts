/**
 * Pure math that turns a scene graph into per-instance transforms.
 *
 * Keeping this free of React and of the three.js scene graph means the tricky
 * parts - bond orientation, dashed segments, thickness by bond order - are
 * unit-testable in Node.
 */

import type { SceneGraph, Vec3 } from './graph'
import { colorForElement, type PaletteId } from './palettes'

export interface AtomInstanceData {
  position: Vec3
  scale: number
  color: string
}

export interface BondSegmentData {
  position: Vec3
  /** Quaternion [x, y, z, w] rotating a Y-axis cylinder onto the bond. */
  quaternion: [number, number, number, number]
  /** [radius, length, radius] for a unit-height, unit-radius cylinder. */
  scale: Vec3
  color: string
}

/** Neutral bond colour, kept distinct from every element colour. */
export const BOND_COLOR = '#94a3b8'
export const DASHED_BOND_COLOR = '#cbd5e1'

export function atomInstances(
  graph: SceneGraph,
  palette: PaletteId = 'cpk',
): AtomInstanceData[] {
  return graph.atoms.map((atom) => ({
    position: atom.position,
    scale: atom.radius,
    color: colorForElement(atom.element, palette),
  }))
}

function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function length(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2])
}

function normalize(v: Vec3): Vec3 {
  const len = length(v)
  return len === 0 ? [0, 1, 0] : [v[0] / len, v[1] / len, v[2] / len]
}

/**
 * Quaternion rotating +Y onto `direction`. Uses the half-way formula:
 * q = (cross(Y, d), 1 + dot(Y, d)) normalised.
 */
export function quaternionFromY(direction: Vec3): [number, number, number, number] {
  const d = normalize(direction)
  const dot = d[1]
  if (dot > 0.999999) return [0, 0, 0, 1]
  if (dot < -0.999999) return [1, 0, 0, 0]

  const w = Math.sqrt((1 + dot) / 2)
  const factor = 1 / (2 * w)
  // cross(up, d) with up = (0, 1, 0) is (d[2], 0, -d[0]).
  return [d[2] * factor, 0, -d[0] * factor, w]
}

/** Cylinder thickness grows with bond order, clamped at a triple bond. */
export function bondRadius(order: number): number {
  return 0.05 + 0.03 * Math.min(3, Math.max(0, order))
}

export function bondSegments(graph: SceneGraph): BondSegmentData[] {
  const atoms = new Map(graph.atoms.map((atom) => [atom.id, atom]))
  const segments: BondSegmentData[] = []

  for (const bond of graph.bonds) {
    const from = atoms.get(bond.from)
    const to = atoms.get(bond.to)
    if (!from || !to) continue

    const delta = subtract(to.position, from.position)
    const distance = length(delta)
    if (distance < 1e-6) continue

    const direction = normalize(delta)
    const quaternion = quaternionFromY(direction)
    const radius = bondRadius(bond.order)
    const count = bond.dashed
      ? Math.max(2, Math.min(9, Math.round(distance / 0.35)))
      : 1
    const span = distance / (2 * count - 1)

    for (let index = 0; index < count; index++) {
      const centre = index * 2 * span + span / 2
      segments.push({
        position: [
          from.position[0] + direction[0] * centre,
          from.position[1] + direction[1] * centre,
          from.position[2] + direction[2] * centre,
        ],
        quaternion,
        scale: [radius, span, radius],
        color: bond.dashed ? DASHED_BOND_COLOR : BOND_COLOR,
      })
    }
  }

  return segments
}
