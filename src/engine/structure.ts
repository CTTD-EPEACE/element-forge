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
import { categorical, metric, unknownMetric, worstConfidence } from './metric'
import { normalizeMix, totalAtoms, type ElementMix } from './mix'
import type { OxidationResult } from './oxidation'
import type {
  CategoricalMetric,
  EngineWarning,
  LatticeType,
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
  /** Crystal-lattice guess from the composition and periodic position. */
  lattice: CategoricalMetric<LatticeType>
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
  let bestCount = Number.POSITIVE_INFINITY
  for (const entry of entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (!element) continue
    const moreElectronegative =
      (element.electronegativityPauling ?? 0) > (best?.electronegativityPauling ?? 0)
    if (!best || entry.count < bestCount || (entry.count === bestCount && moreElectronegative)) {
      best = element
      bestCount = entry.count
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

function isMetalCategory(category: Element['category']): boolean {
  return [
    'alkali-metal',
    'alkaline-earth-metal',
    'transition-metal',
    'post-transition-metal',
    'lanthanide',
    'actinide',
  ].includes(category)
}

/**
 * Lattice of a pure element from its periodic position. These are the
 * room-temperature structures of the common elements; polymorphs are ignored.
 */
function latticeForElement(element: Element): { lattice: LatticeType; source: string } {
  if (element.category === 'noble-gas' || element.phaseAtStp === 'gas') {
    return { lattice: 'unknown', source: 'a gas at STP has no crystal lattice' }
  }
  if (element.category === 'lanthanide' || element.category === 'actinide') {
    return { lattice: 'hcp', source: 'most f-block metals are hexagonal close-packed' }
  }

  const group = element.group
  switch (group) {
    case 1:
      return { lattice: 'bcc', source: 'group 1 metals crystallise body-centred cubic' }
    case 2:
      return element.period <= 3
        ? { lattice: 'hcp', source: 'Be and Mg are hexagonal close-packed' }
        : { lattice: 'fcc', source: 'heavier group 2 metals are face-centred cubic' }
    case 3:
    case 4:
      return { lattice: 'hcp', source: 'group 3-4 metals are typically hexagonal close-packed' }
    case 5:
    case 6:
    case 7:
    case 8:
      return { lattice: 'bcc', source: 'group 5-8 metals are typically body-centred cubic' }
    case 9:
      return { lattice: 'hcp', source: 'group 9 metals are hexagonal close-packed' }
    case 10:
    case 11:
      return { lattice: 'fcc', source: 'group 10-11 metals are face-centred cubic' }
    case 12:
      return { lattice: 'hcp', source: 'group 12 metals are hexagonal close-packed' }
    case 13:
      return { lattice: 'fcc', source: 'group 13 metals are typically face-centred cubic' }
    case 14:
      return { lattice: 'diamond', source: 'group 14 solids adopt the diamond structure' }
    default:
      return { lattice: 'unknown', source: 'no lattice rule for this group' }
  }
}

/** Lattice guess for a whole mix: elements first, then simple compound types. */
function guessLattice(entries: { symbol: string; count: number }[]): CategoricalMetric<LatticeType> {
  const facts = entries.flatMap(({ symbol }) => {
    const element = elementsBySymbol.get(symbol)
    return element ? [element] : []
  })
  if (facts.length === 0) {
    return categorical('unknown', 'unknown', 'no elements to place in a lattice')
  }

  if (facts.length === 1) {
    const guess = latticeForElement(facts[0])
    return categorical(
      guess.lattice,
      guess.lattice === 'unknown' ? 'unknown' : 'interpolated',
      guess.source,
    )
  }

  const has = (symbol: string) => entries.some((entry) => entry.symbol === symbol)
  const metal = facts.filter((element) => isMetalCategory(element.category))
  const halogen = facts.some((element) => element.category === 'halogen')

  if (metal.length === facts.length) {
    const dominant = [...entries].sort((a, b) => b.count - a.count || a.symbol.localeCompare(b.symbol))[0]
    const element = elementsBySymbol.get(dominant.symbol)
    if (element) {
      const guess = latticeForElement(element)
      return categorical(
        guess.lattice,
        guess.lattice === 'unknown' ? 'unknown' : 'speculative',
        `${dominant.symbol} dominates the alloy; ${guess.source}`,
      )
    }
  }

  if (metal.length > 0 && halogen && entries.length === 2) {
    return categorical(
      'rock-salt',
      'speculative',
      '1:1 metal halides often adopt the rock-salt structure',
      'crystal polymorphs are not modelled',
    )
  }

  if (has('O') && entries.length === 3) {
    const oxygen = entries.find((entry) => entry.symbol === 'O')
    const others = entries.filter((entry) => entry.symbol !== 'O')
    if (oxygen && oxygen.count >= 3 && others.length === 2) {
      return categorical(
        'perovskite',
        'speculative',
        'ABO3 stoichiometry with two cations suggests a perovskite',
      )
    }
  }

  return categorical('unknown', 'unknown', 'no crystal-structure rule for this combination')
}

export function analyzeStructure({ mix, bonding }: StructuralInput): StructuralResult {
  const entries = normalizeMix(mix).entries
  const atoms = totalAtoms(mix)
  const warnings: EngineWarning[] = []
  const center = centralAtom(entries, bonding)
  const lattice = guessLattice(entries)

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
      lattice,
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
      lattice,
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
    lattice,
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
