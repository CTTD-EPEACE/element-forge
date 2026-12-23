/**
 * Scene graph: turns an engine evaluation into atoms and bonds the 3D
 * renderer can instance.
 *
 * The chemistry engine models bonds per element pair, not per atom, so this
 * builder makes a simple, deterministic molecular graph: expand the mix into
 * atoms, pick a central atom (least abundant, then most electronegative) and
 * bond every other atom to it. Bond order and type come from the engine's
 * bond estimate for that element pair. EF-27 relaxes the positions.
 */

import type { Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { EngineEvaluation } from '../engine/evaluate'
import { metric, unknownMetric } from '../engine/metric'
import type { BondEstimate, BondType, Metric } from '../engine/types'

export type Vec3 = [number, number, number]

export interface SceneAtom {
  id: string
  symbol: string
  element: Element
  position: Vec3
  /** Display radius in scene units (not a physical radius). */
  radius: number
  oxidationState: number | null
  /** Estimated partial charge with provenance. */
  partialCharge: Metric
}

export interface SceneBond {
  id: string
  from: string
  to: string
  order: number
  type: BondType
  /** Dative / weak bonds render dashed. */
  dashed: boolean
}

export interface SceneGraph {
  atoms: SceneAtom[]
  bonds: SceneBond[]
}

/** Hard cap so a huge workbench cannot exhaust memory in the renderer. */
export const MAX_SCENE_ATOMS = 2000

/** Display radius from the covalent (or van der Waals) radius. */
export function displayRadius(element: Element): number {
  const pm = element.covalentRadiusPm ?? element.vanDerWaalsRadiusPm ?? 100
  return Math.min(0.9, Math.max(0.25, 0.15 + pm / 200))
}

/** Deterministic points on a sphere (golden-angle spiral). */
export function fibonacciSphere(index: number, total: number, radius: number): Vec3 {
  // A single point still belongs on the sphere - returning the origin would
  // put it on top of the centre atom and blow up the force layout.
  if (total <= 1) return [radius, 0, 0]
  const golden = Math.PI * (3 - Math.sqrt(5))
  const y = 1 - (index / (total - 1)) * 2
  const r = Math.sqrt(Math.max(0, 1 - y * y))
  const theta = golden * index
  return [Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius]
}

function bondKey(a: string, b: string): string {
  return [a, b].sort().join('-')
}

function findBond(bonds: BondEstimate[], a: string, b: string): BondEstimate | undefined {
  const key = bondKey(a, b)
  return bonds.find((bond) => bondKey(bond.pair[0], bond.pair[1]) === key)
}

export interface SceneGraphOptions {
  /** Maximum atoms to include (defaults to MAX_SCENE_ATOMS). */
  maxAtoms?: number
}

export function buildSceneGraph(
  evaluation: EngineEvaluation,
  { maxAtoms = MAX_SCENE_ATOMS }: SceneGraphOptions = {},
): SceneGraph {
  const atoms: SceneAtom[] = []
  const counts = new Map<string, number>()
  const ionicBySymbol = new Map<string, number>()
  for (const bond of evaluation.bonding.bonds) {
    const character = bond.ionicCharacter.value
    if (character === null) continue
    for (const symbol of bond.pair) {
      ionicBySymbol.set(symbol, Math.max(ionicBySymbol.get(symbol) ?? 0, character))
    }
  }

  for (const entry of evaluation.mix.entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (!element) continue
    counts.set(entry.symbol, (counts.get(entry.symbol) ?? 0) + entry.count)
    const state =
      evaluation.oxidation.assignments.find((assignment) => assignment.symbol === entry.symbol)
        ?.state ?? null
    const ionic = ionicBySymbol.get(entry.symbol) ?? 0
    const partialCharge: Metric =
      state === null
        ? unknownMetric('e', 'partial charge', 'no oxidation state assigned')
        : metric(
            Number((state * (0.2 + (0.8 * ionic) / 100)).toFixed(3)),
            'e',
            'speculative',
            'oxidation state scaled by bond ionic character',
          )
    for (let index = 0; index < entry.count && atoms.length < maxAtoms; index++) {
      atoms.push({
        id: `${entry.symbol}-${index}`,
        symbol: entry.symbol,
        element,
        position: [0, 0, 0],
        radius: displayRadius(element),
        oxidationState: state,
        partialCharge,
      })
    }
  }

  // Centre: least abundant, then most electronegative, then alphabetical.
  const centreSymbol = [...counts.entries()]
    .sort(
      (a, b) =>
        a[1] - b[1] ||
        (elementsBySymbol.get(b[0])?.electronegativityPauling ?? 0) -
          (elementsBySymbol.get(a[0])?.electronegativityPauling ?? 0) ||
        a[0].localeCompare(b[0]),
    )[0]?.[0]

  const centre = atoms.find((atom) => atom.symbol === centreSymbol)
  const ligands = atoms.filter((atom) => atom !== centre)

  if (centre) {
    const shell = 2.2 + Math.cbrt(Math.max(1, ligands.length)) * 0.35
    ligands.forEach((atom, index) => {
      atom.position = fibonacciSphere(index, ligands.length, shell)
    })
  } else {
    // No centre (empty mix): spread whatever exists on a sphere.
    atoms.forEach((atom, index) => {
      atom.position = fibonacciSphere(index, atoms.length, 2.2)
    })
  }

  const bonds: SceneBond[] = []
  if (centre) {
    for (const ligand of ligands) {
      const estimate = findBond(evaluation.bonding.bonds, centre.symbol, ligand.symbol)
      const order = estimate?.bondOrder.value ?? 1
      const type: BondType = estimate?.type ?? 'covalent'
      bonds.push({
        id: `${centre.id}-${ligand.id}`,
        from: centre.id,
        to: ligand.id,
        order,
        type,
        dashed: type === 'coordinate' || type === 'hydrogen' || order < 1,
      })
    }
  }

  return { atoms, bonds }
}
