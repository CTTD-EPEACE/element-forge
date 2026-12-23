/**
 * Formation animation timeline (EF-29).
 *
 * A pure function of progress, so the same progress always yields the same
 * frame (deterministic replay):
 *
 * - atoms fly in from the workbench origin, staggered during the first half,
 * - bonds appear sequentially after that,
 * - the mood (warm burst vs cool absorption) follows the sign of ΔH.
 */

import type { SceneGraph, Vec3 } from './graph'

export type FormationMood = 'exothermic' | 'endothermic' | 'neutral'

export interface FormationFrame {
  progress: number
  atomProgress: number
  bondProgress: number
  /** Interpolated atom positions, keyed by atom id. */
  atomPositions: Map<string, Vec3>
  visibleBonds: number
  mood: FormationMood
}

export interface FormationOptions {
  /** Where atoms fly in from - the workbench. */
  origin?: Vec3
  /** ΔH in kJ/mol; its sign sets the mood. */
  enthalpyKjMol?: number | null
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

export function moodForEnthalpy(enthalpyKjMol: number | null | undefined): FormationMood {
  if (enthalpyKjMol === null || enthalpyKjMol === undefined) return 'neutral'
  if (enthalpyKjMol < -10) return 'exothermic'
  if (enthalpyKjMol > 10) return 'endothermic'
  return 'neutral'
}

const FLY_IN_END = 0.5
const BOND_START = 0.4
const BOND_END = 0.9

export function formationFrame(
  graph: SceneGraph,
  progress: number,
  { origin = [0, -3, 0], enthalpyKjMol = null }: FormationOptions = {},
): FormationFrame {
  const p = clamp01(progress)
  const positions = new Map<string, Vec3>()
  const atoms = graph.atoms.length

  graph.atoms.forEach((atom, index) => {
    // Stagger the start so the atoms arrive one after another.
    const start = atoms <= 1 ? 0 : (index / atoms) * (FLY_IN_END - 0.2)
    const local = clamp01((p - start) / 0.4)
    const eased = easeOutCubic(local)
    positions.set(atom.id, [
      origin[0] + (atom.position[0] - origin[0]) * eased,
      origin[1] + (atom.position[1] - origin[1]) * eased,
      origin[2] + (atom.position[2] - origin[2]) * eased,
    ])
  })

  const bondProgress = clamp01((p - BOND_START) / (BOND_END - BOND_START))

  return {
    progress: p,
    atomProgress: clamp01(p / FLY_IN_END),
    bondProgress,
    atomPositions: positions,
    visibleBonds: Math.min(graph.bonds.length, Math.floor(bondProgress * graph.bonds.length + 1e-9)),
    mood: moodForEnthalpy(enthalpyKjMol),
  }
}

/** The graph as it looks in a frame: interpolated positions and formed bonds. */
export function frameGraph(graph: SceneGraph, frame: FormationFrame): SceneGraph {
  return {
    atoms: graph.atoms.map((atom) => ({
      ...atom,
      position: frame.atomPositions.get(atom.id) ?? atom.position,
    })),
    bonds: graph.bonds.slice(0, frame.visibleBonds),
  }
}
