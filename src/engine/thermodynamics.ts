/**
 * Thermodynamic metrics (EF-18).
 *
 * Heuristic, deliberately simple:
 *
 * - ΔH ≈ −Σ (bond order × (200 + 40 ΔEN)) kJ per bond, weighted by how many
 *   such bonds the stoichiometry allows. Elements in their reference state
 *   (a single distinct element) have ΔH = 0.
 * - ΔS from a particle-count model: reactant atoms carry an entropy that
 *   depends on their phase, the product is one compact molecule. A calibration
 *   factor keeps the magnitude in the range typical for gas-phase formation.
 * - ΔG = ΔH − TΔS at 298.15 K.
 *
 * Every number is `speculative` by design: the model gets directions and
 * comparisons right, not exact values. Tests assert signs and ordering only.
 */

import type { Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { BondResult } from './bonding'
import { metric } from './metric'
import { normalizeMix, totalAtoms, type ElementMix } from './mix'
import type { OxidationResult } from './oxidation'
import type { CombinationMetrics, EngineWarning, Metric } from './types'

export const STANDARD_TEMPERATURE_K = 298.15

/** kJ per mol <-> eV per particle. */
const KJ_PER_EV = 96.485

/** Calibration for the particle-count entropy model (see header). */
const ENTROPY_CALIBRATION = 0.3

export type ThermodynamicMetrics = Pick<
  CombinationMetrics,
  'totalEnergyEv' | 'enthalpyKjMol' | 'gibbsKjMol' | 'entropyJmolK' | 'heatKj'
>

export interface ThermodynamicResult {
  metrics: ThermodynamicMetrics
  warnings: EngineWarning[]
}

export interface ThermodynamicInput {
  mix: ElementMix
  oxidation: OxidationResult
  bonding: BondResult
  /** Conditions temperature; defaults to 298.15 K (STP). */
  temperatureK?: number
}

/** Rough molar entropy of an element at STP in J/(mol·K). */
function atomEntropy(element: Element): number {
  switch (element.phaseAtStp) {
    case 'gas':
      return 130
    case 'liquid':
      return 75
    case 'solid':
      return 35
    default:
      return 60
  }
}

/** How many bonds the stoichiometry allows between a pair. */
function pairWeight(symbolA: string, symbolB: string, countA: number, countB: number): number {
  return symbolA === symbolB ? (countA * (countA - 1)) / 2 : countA * countB
}

export function computeThermodynamics({
  mix,
  oxidation,
  bonding,
  temperatureK = STANDARD_TEMPERATURE_K,
}: ThermodynamicInput): ThermodynamicResult {
  const entries = normalizeMix(mix).entries
  const counts = new Map(entries.map((entry) => [entry.symbol, entry.count]))
  const atoms = totalAtoms(mix)
  const warnings: EngineWarning[] = []

  // Enthalpy of formation: bond energy released, weighted by bond multiplicity.
  let enthalpy = 0
  for (const bond of bonding.bonds) {
    const [a, b] = bond.pair
    const weight = pairWeight(a, b, counts.get(a) ?? 1, counts.get(b) ?? 1)
    const order = bond.bondOrder.value ?? 1
    const deltaEN = bond.electronegativityDelta.value ?? 0
    // Negative bond orders contribute destabilisation, not energy release.
    const perBond = order >= 0 ? order * (200 + 40 * deltaEN) : order * 200
    enthalpy -= weight * perBond
  }

  const isReferenceState = entries.length === 1
  if (isReferenceState || bonding.bonds.length === 0) enthalpy = 0

  // Entropy: atoms lose translational freedom when they condense into one
  // molecule. Product entropy grows a little with size and bonding.
  let reactantEntropy = 0
  for (const entry of entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (element) reactantEntropy += entry.count * atomEntropy(element)
  }
  const productEntropy = isReferenceState ? reactantEntropy : 20 * atoms + 10 * bonding.bonds.length
  const entropy = isReferenceState
    ? 0
    : (productEntropy - reactantEntropy) * ENTROPY_CALIBRATION

  const gibbs = enthalpy - (temperatureK * entropy) / 1000
  const heat = -enthalpy

  const source = `bond-energy and particle-entropy heuristic at ${temperatureK.toFixed(2)} K`
  const confidence = isReferenceState ? 'derived' : 'speculative'
  const note = isReferenceState ? 'reference state of an element: no formation' : undefined

  const make = (value: number, unit: string, what: string): Metric =>
    metric(Number(value.toFixed(2)), unit, confidence, `${source} (${what})`, note)

  if (oxidation.netCharge !== 0) {
    warnings.push({
      code: 'charge-imbalance',
      severity: 'info',
      title: 'Thermodynamics of a charged formula',
      message: 'The estimated energies assume a neutral species; a net charge adds electrostatic energy that is not modelled.',
      why: `The assigned oxidation states leave a net charge of ${oxidation.netCharge}.`,
      changes: [],
    })
  }

  return {
    metrics: {
      enthalpyKjMol: make(enthalpy, 'kJ/mol', 'ΔH'),
      gibbsKjMol: make(gibbs, 'kJ/mol', 'ΔG'),
      entropyJmolK: make(entropy, 'J/(mol·K)', 'ΔS'),
      heatKj: make(heat, 'kJ', 'q = -ΔH'),
      totalEnergyEv: make(enthalpy / KJ_PER_EV, 'eV', 'E = ΔH / 96.485'),
    },
    warnings,
  }
}
