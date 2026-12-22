/**
 * Structural and geometric metrics (EF-19).
 *
 * VSEPR is applied to a central atom - the element with the largest share of
 * bonds - using the electron-domain count from its assigned oxidation state:
 *
 *   lone pairs = (valence electrons - electrons used in bonds) / 2
 *   steric number = bond domains + lone pairs
 *
 * Diatomics are always linear. Anything VSEPR cannot place is `unknown` with
 * speculative confidence, never an error.
 */

import type { Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { BondResult } from './bonding'
import { metric, unknownMetric, worstConfidence } from './metric'
import { normalizeMix, totalAtoms, type ElementMix } from './mix'
import type { OxidationResult } from './oxidation'
import type {
  EngineWarning,
  Metric,
  MolecularGeometry,
  MolecularShape,
  VseprGeometry,
} from './types'

const VSEPR: Record<number, { vsepr: VseprGeometry; hybrid: string; angle: number }> = {
  2: { vsepr: 'linear', hybrid: 'sp', angle: 180 },
  3: { vsepr: 'trigonal-planar', hybrid: 'sp2', angle: 120 },
  4: { vsepr: 'tetrahedral', hybrid: 'sp3', angle: 109.5 },
  5: { vsepr: 'trigonal-bipyramidal', hybrid: 'sp3d', angle: 90 },
  6: { vsepr: 'octahedral', hybrid: 'sp3d2', angle: 90 },
}

function shapeFor(vsepr: VseprGeometry, lonePairs: number): MolecularShape {
  switch (vsepr) {
    case 'linear':
      return 'linear'
    case 'trigonal-planar':
      return lonePairs >= 2 ? 'linear' : lonePairs === 1 ? 'bent' : 'trigonal-planar'
    case 'tetrahedral':
      return lonePairs >= 2 ? 'bent' : lonePairs === 1 ? 'trigonal-pyramidal' : 'tetrahedral'
    case 'trigonal-bipyramidal':
      return lonePairs >= 3
        ? 'linear'
        : lonePairs === 2
          ? 't-shaped'
          : lonePairs === 1
            ? 'see-saw'
            : 'trigonal-bipyramidal'
    case 'octahedral':
      return lonePairs === 2 ? 'square-planar' : lonePairs === 1 ? 'square-pyramidal' : 'octahedral'
    default:
      return 'unknown'
  }
}

export interface StructuralMetrics {
  averageBondLengthPm: Metric
  coordinationNumber: Metric
  bondsPerAtom: Metric
}

export interface StructuralResult {
  geometry: MolecularGeometry
  metrics: StructuralMetrics
  warnings: EngineWarning[]
}

export interface StructuralInput {
  mix: ElementMix
  oxidation: OxidationResult
  bonding: BondResult
}

function centralAtom(
  entries: { symbol: string; count: number }[],
  bonding: BondResult,
): Element | undefined {
  // The atom present in the smallest number is usually the centre (H2O -> O,
  // CO2 -> C, CH4 -> C). Ties go to the most electronegative element.
  let best: Element | undefined
  for (const entry of entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (!element) continue
    if (
      !best ||
      entry.count < (entries.find((e) => e.symbol === best!.symbol)?.count ?? 0) ||
      (entry.count === (entries.find((e) => e.symbol === best.symbol)?.count ?? 0) &&
        (element.electronegativityPauling ?? 0) > (best.electronegativityPauling ?? 0))
    ) {
      best = element
    }
  }
  return bonding.bonds.length > 0 ? best : undefined
}

/** Lewis shared pairs between two atoms (H needs a duet). */
function sharedPairs(a: Element, b: Element): number {
  const need = (element: Element) =>
    element.symbol === 'H' ? 1 : Math.max(0, 8 - element.valenceElectrons)
  return Math.min(need(a), need(b))
}

export function analyzeStructure({ mix, bonding }: StructuralInput): StructuralResult {
  const entries = normalizeMix(mix).entries
  const atoms = totalAtoms(mix)
  const warnings: EngineWarning[] = []
  const center = centralAtom(entries, bonding)

  // Diatomics are always linear.
  if (atoms === 2) {
    return {
      geometry: {
        vsepr: 'linear',
        shape: 'linear',
        hybridisation: 'sp',
        stericNumber: 2,
        bondPairs: 1,
        lonePairs: 0,
        idealAngleDeg: 180,
        confidence: 'derived',
        source: 'diatomic - always linear',
      },
      metrics: summarize(entries, bonding),
      warnings,
    }
  }

  if (!center) {
    return {
      geometry: {
        vsepr: 'unknown',
        shape: 'unknown',
        hybridisation: 'unknown',
        stericNumber: 0,
        bondPairs: 0,
        lonePairs: 0,
        idealAngleDeg: null,
        confidence: 'unknown',
        source: 'no bonds to analyse',
      },
      metrics: summarize(entries, bonding),
      warnings,
    }
  }

  let bondPairs = 0
  let electronsUsed = 0
  for (const bond of bonding.bonds) {
    const [a, b] = bond.pair
    if (a !== center.symbol && b !== center.symbol) continue
    const countA = entries.find((e) => e.symbol === a)?.count ?? 1
    const countB = entries.find((e) => e.symbol === b)?.count ?? 1
    const weight = a === b ? (countA * (countA - 1)) / 2 : countA * countB
    const partner = elementsBySymbol.get(a === center.symbol ? b : a)
    const shared = partner ? Math.min(sharedPairs(center, partner), 2) : 1
    bondPairs += weight
    electronsUsed += weight * shared
  }

  const valence = center.valenceElectrons
  const lonePairs = Math.max(0, Math.floor((valence - electronsUsed) / 2))
  const stericNumber = bondPairs + lonePairs
  const domain = VSEPR[stericNumber]

  if (!domain) {
    warnings.push({
      code: 'missing-property',
      severity: 'info',
      title: `VSEPR cannot place ${center.symbol}`,
      message: `Steric number ${stericNumber} has no standard geometry.`,
      why: 'The heuristic assigned an unusual number of electron domains.',
      changes: [],
    })
  }

  const vsepr = domain?.vsepr ?? 'unknown'
  const confidence = worstConfidence(
    domain ? 'derived' : 'unknown',
    ...bonding.bonds.map((bond) => bond.bondOrder.confidence),
  )

  return {
    geometry: {
      vsepr,
      shape: shapeFor(vsepr, lonePairs),
      hybridisation: domain?.hybrid ?? 'unknown',
      stericNumber,
      bondPairs,
      lonePairs,
      idealAngleDeg: domain?.angle ?? null,
      confidence,
      source: 'VSEPR from electron-domain count',
    },
    metrics: summarize(entries, bonding),
    warnings,
  }
}

/** Bond length average, coordination of the busiest atom, bond density. */
function summarize(
  entries: { symbol: string; count: number }[],
  bonding: BondResult,
): StructuralMetrics {
  const lengths = bonding.bonds
    .map((bond) => bond.lengthPm.value)
    .filter((value): value is number => value !== null)

  const partners = new Map<string, Set<string>>()
  for (const bond of bonding.bonds) {
    const [a, b] = bond.pair
    if (!partners.has(a)) partners.set(a, new Set())
    if (!partners.has(b)) partners.set(b, new Set())
    partners.get(a)!.add(b)
    partners.get(b)!.add(a)
  }
  const coordination = Math.max(0, ...[...partners.values()].map((set) => set.size))

  const atoms = entries.reduce((sum, entry) => sum + entry.count, 0)
  const bondDensity = atoms === 0 ? 0 : bonding.bonds.length / atoms

  return {
    averageBondLengthPm:
      lengths.length === 0
        ? unknownMetric('pm', 'average bond length')
        : metric(
            Number((lengths.reduce((sum, value) => sum + value, 0) / lengths.length).toFixed(1)),
            'pm',
            'derived',
            'mean of estimated covalent bond lengths',
          ),
    coordinationNumber: metric(coordination, '', 'derived', 'distinct bonded partners'),
    bondsPerAtom: metric(Number(bondDensity.toFixed(3)), '', 'derived', 'bond entries / atoms'),
  }
}
