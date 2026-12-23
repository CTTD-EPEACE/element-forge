/**
 * Bond classification and bond-order estimation (EF-13).
 *
 * Bond type follows the rules in docs/CHEMISTRY_MODEL.md: the metal /
 * nonmetal split first, then the Pauling electronegativity difference.
 *
 * Bond order uses a simplified molecular-orbital filling of the valence
 * electrons (period-2 ordering). For ordinary pairs it reproduces the
 * textbook diatomics (H2 1, N2 3, O2 2, F2 1, Ne2 0); when a forced negative
 * oxidation state adds more electrons than the bonding orbitals can hold, the
 * surplus must occupy antibonding orbitals and the order goes negative. That
 * is reported, not clamped, with a `negative-bond-order` warning.
 */

import type { Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import { metric, unknownMetric, worstConfidence } from './metric'
import { normalizeMix, type ElementMix } from './mix'
import type {
  BondEstimate,
  BondType,
  EngineWarning,
  OxidationAssignment,
} from './types'
import { BOND_TYPES } from './types'

type Role = 'metal' | 'nonmetal' | 'metalloid'

function roleOf(element: Element): Role {
  switch (element.category) {
    case 'alkali-metal':
    case 'alkaline-earth-metal':
    case 'transition-metal':
    case 'post-transition-metal':
    case 'lanthanide':
    case 'actinide':
      return 'metal'
    case 'metalloid':
      return 'metalloid'
    case 'unknown':
      return 'nonmetal'
    default:
      return 'nonmetal'
  }
}

/**
 * Bond type from the two roles and the electronegativity difference.
 * `deltaEN` is null when either electronegativity is unknown.
 */
export function classifyBondType(a: Element, b: Element, deltaEN: number | null): BondType {
  const roleA = roleOf(a)
  const roleB = roleOf(b)

  if (roleA === 'metal' && roleB === 'metal') return 'metallic'

  const bothNonmetalLike =
    (roleA === 'nonmetal' || roleA === 'metalloid') &&
    (roleB === 'nonmetal' || roleB === 'metalloid')

  if (bothNonmetalLike) {
    // Nonmetal + nonmetal: only covalent character is possible, even at a
    // large ΔEN (HF is polar covalent, not ionic).
    if (deltaEN === null) return 'covalent'
    return deltaEN >= 0.4 ? 'polar-covalent' : 'covalent'
  }

  // Metal on one side, nonmetal or metalloid on the other.
  if (deltaEN === null) return 'ionic'
  if (deltaEN >= 1.7) return 'ionic'
  if (deltaEN >= 0.4) return 'polar-covalent'
  return 'metallic'
}

/** Pauling estimate: % ionic character = (1 - exp(-ΔEN² / 4)) * 100. */
export function percentIonicCharacter(deltaEN: number): number {
  return (1 - Math.exp(-0.25 * deltaEN * deltaEN)) * 100
}

interface Orbital {
  capacity: number
  bonding: boolean
}

/** Period-2 p-block filling order: σ2s, σ*2s, π2p, σ2p, π*2p, σ*2p. */
const ORBITALS_P: Orbital[] = [
  { capacity: 2, bonding: true },
  { capacity: 2, bonding: false },
  { capacity: 4, bonding: true },
  { capacity: 2, bonding: true },
  { capacity: 4, bonding: false },
  { capacity: 2, bonding: false },
]

/** H and He only use the 1s shell. */
const ORBITALS_S: Orbital[] = [
  { capacity: 2, bonding: true },
  { capacity: 2, bonding: false },
]

/**
 * Fill orbitals in order and return (bonding - antibonding) / 2.
 * Electrons beyond every orbital still count as antibonding, which is the
 * only way the order can go negative.
 */
export function bondOrderFromElectrons(electrons: number, orbitals = ORBITALS_P): number {
  let remaining = Math.max(0, electrons)
  let bonding = 0
  let antibonding = 0

  for (const orbital of orbitals) {
    const filled = Math.min(remaining, orbital.capacity)
    if (orbital.bonding) bonding += filled
    else antibonding += filled
    remaining -= filled
    if (remaining === 0) break
  }

  antibonding += remaining
  return (bonding - antibonding) / 2
}

function orbitalsFor(a: Element, b: Element): Orbital[] {
  const light = (element: Element) => element.symbol === 'H' || element.symbol === 'He'
  return light(a) && light(b) ? ORBITALS_S : ORBITALS_P
}

/** Shortest bond order factor for length: single 1, double ~0.88, triple ~0.81. */
function lengthFactor(bondOrder: number): number {
  if (bondOrder <= 1) return 1
  return 1 - 0.12 * Math.log2(bondOrder)
}

function stateOf(symbol: string, assignments: Map<string, number>): number {
  return assignments.get(symbol) ?? 0
}

export interface BondResult {
  bonds: BondEstimate[]
  primary: BondType
  warnings: EngineWarning[]
}

/**
 * Classify every pair in the mix. Self-pairs are included when an element
 * appears at least twice (so O2 has an O-O bond). There is no cap on pairs.
 */
export function classifyBonds(
  mix: ElementMix,
  oxidation: OxidationAssignment[] = [],
): BondResult {
  const entries = normalizeMix(mix).entries
  const states = new Map(oxidation.map((assignment) => [assignment.symbol, assignment.state]))
  const bonds: BondEstimate[] = []
  const warnings: EngineWarning[] = []

  for (let i = 0; i < entries.length; i++) {
    for (let j = i; j < entries.length; j++) {
      if (i === j && entries[i].count < 2) continue

      const a = elementsBySymbol.get(entries[i].symbol)
      const b = elementsBySymbol.get(entries[j].symbol)
      if (!a || !b) continue

      const enA = a.electronegativityPauling
      const enB = b.electronegativityPauling
      const deltaEN = enA === null || enB === null ? null : Math.abs(enA - enB)

      const type = classifyBondType(a, b, deltaEN)

      const electronegativityDelta =
        deltaEN === null
          ? unknownMetric('', 'Pauling electronegativity', 'missing for at least one element')
          : metric(deltaEN, '', 'derived', 'Pauling electronegativity (dataset)')

      const ionicCharacter =
        deltaEN === null
          ? unknownMetric('%', 'Pauling ionic-character estimate')
          : metric(percentIonicCharacter(deltaEN), '%', 'derived', 'Pauling: 1 - exp(-ΔEN²/4)')

      // Valence electrons, plus any electrons gained in negative oxidation states.
      const electrons =
        a.valenceElectrons +
        b.valenceElectrons +
        Math.max(0, -stateOf(a.symbol, states)) +
        Math.max(0, -stateOf(b.symbol, states))

      const order = bondOrderFromElectrons(electrons, orbitalsFor(a, b))
      const bondOrder = metric(order, '', 'derived', 'simplified MO filling')

      const radiusA = a.covalentRadiusPm
      const radiusB = b.covalentRadiusPm
      const lengthPm =
        radiusA === null || radiusB === null
          ? unknownMetric('pm', 'sum of covalent radii', 'missing for at least one element')
          : metric(
              (radiusA + radiusB) * lengthFactor(Math.max(order, 1)),
              'pm',
              'derived',
              'sum of covalent radii, corrected for bond order',
            )

      // Bond dissociation energy is part of the thermodynamics module (EF-18).
      const energyKjMol = unknownMetric('kJ/mol', 'bond-energy model lands with EF-18')

      const secondaryTypes: BondType[] = []
      const isHydrogenPair =
        (a.symbol === 'H' && ['N', 'O', 'F'].includes(b.symbol)) ||
        (b.symbol === 'H' && ['N', 'O', 'F'].includes(a.symbol))
      if (isHydrogenPair) secondaryTypes.push('hydrogen')

      const noblePair = a.category === 'noble-gas' && b.category === 'noble-gas'
      if (noblePair) {
        warnings.push({
          code: 'noble-gas-reactivity',
          severity: 'info',
          title: `${a.symbol}-${b.symbol}: noble-gas pair`,
          message: 'Both atoms have filled valence shells, so the estimated bond order is at most zero.',
          why: 'Noble gases have a full outer shell and normally form no bond.',
          changes: [
            {
              path: `bonds.${a.symbol}-${b.symbol}.bondOrder`,
              label: `${a.symbol}-${b.symbol} bond order`,
              before: 0,
              after: bondOrder.value,
            },
          ],
        })
      }

      if (order < 0) {
        warnings.push({
          code: 'negative-bond-order',
          severity: 'exotic',
          title: `${a.symbol}-${b.symbol}: negative bond order (${order})`,
          message: 'Antibonding electrons outnumber bonding electrons, so the pair is predicted to be unstable.',
          why: 'The electron count exceeds what the bonding orbitals can hold - usually a forced negative oxidation state.',
          changes: [
            {
              path: `bonds.${a.symbol}-${b.symbol}.bondOrder`,
              label: `${a.symbol}-${b.symbol} bond order`,
              before: 0,
              after: order,
            },
          ],
          atoms: [a.symbol, b.symbol],
          explanationKey: 'negative-bond-order',
        })
      }

      if (deltaEN === null) {
        warnings.push({
          code: 'missing-electronegativity',
          severity: 'info',
          title: `${a.symbol}-${b.symbol}: unknown electronegativity`,
          message: 'The bond type falls back to the metal/nonmetal rule.',
          why: 'At least one element has no Pauling electronegativity in the dataset.',
          changes: [],
        })
      }

      const confidence = worstConfidence(
        electronegativityDelta.confidence,
        bondOrder.confidence,
        lengthPm.confidence,
      )

      bonds.push({
        pair: [a.symbol, b.symbol],
        type,
        secondaryTypes: secondaryTypes.length > 0 ? secondaryTypes : undefined,
        electronegativityDelta,
        bondOrder,
        ionicCharacter,
        lengthPm,
        energyKjMol,
        note:
          roleOf(a) === 'metalloid' || roleOf(b) === 'metalloid'
            ? 'metalloid - borderline classification'
            : confidence === 'unknown'
              ? 'low-confidence bond'
              : undefined,
      })
    }
  }

  // Primary type: the one with the largest share of atom pairs.
  let primary: BondType = 'unknown'
  if (bonds.length > 0) {
    const weights = new Map<BondType, number>()
    for (const bond of bonds) {
      const [symbolA, symbolB] = bond.pair
      const countA = entries.find((e) => e.symbol === symbolA)?.count ?? 1
      const countB = entries.find((e) => e.symbol === symbolB)?.count ?? 1
      const weight = symbolA === symbolB ? (countA * (countA - 1)) / 2 : countA * countB
      weights.set(bond.type, (weights.get(bond.type) ?? 0) + weight)
    }

    let bestWeight = -1
    for (const type of BOND_TYPES) {
      const weight = weights.get(type) ?? 0
      if (weight > bestWeight) {
        bestWeight = weight
        primary = type
      }
    }
  }

  return { bonds, primary, warnings }
}
