/**
 * Plausibility scoring and rule-violation warnings (EF-14).
 *
 * The score is a weighted sum of success factors, each in [-1, 1]:
 *
 *   plausibility = (sum(weight_i * factor_i) + 1) / 2   in [0, 1]
 *
 * It is a ranking aid for exploring combinations - not a probability and not
 * a prediction of a real laboratory outcome. Every factor is returned so the
 * UI can show where the score comes from.
 */

import type { Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { BondResult } from './bonding'
import { metric, worstConfidence } from './metric'
import { normalizeMix, totalAtoms, type ElementMix } from './mix'
import type { OxidationResult } from './oxidation'
import type { EngineWarning, Metric, SuccessFactor } from './types'

/** Closed-shell electron counts (noble-gas configurations). */
const NOBLE_COUNTS = new Set([0, 2, 10, 18, 36, 54, 86, 118])

const WEIGHTS = {
  chargeBalance: 0.3,
  octet: 0.2,
  oxidationReliability: 0.15,
  bondHealth: 0.2,
  dataCoverage: 0.15,
} as const

export interface PlausibilityResult {
  /** 0..1 ranking score, not a probability. */
  plausibility: Metric
  successFactors: SuccessFactor[]
  warnings: EngineWarning[]
}

export interface PlausibilityInput {
  mix: ElementMix
  oxidation: OxidationResult
  bonding: BondResult
}

/** Electrons on the atom after the oxidation-state shift. */
function electronsAfter(element: Element, state: number): number {
  return state > 0 ? element.valenceElectrons - state : element.valenceElectrons + -state
}

/** Whether a bond is covalent-ish (bond order is meaningful for it). */
function isCovalent(type: BondResult['primary']): boolean {
  return type === 'covalent' || type === 'polar-covalent' || type === 'coordinate'
}

/** Per-bond health in [-1, 1]. */
function bondHealth(bond: BondResult['bonds'][number]): number {
  const order = bond.bondOrder.value
  if (order === null) return 0
  if (!isCovalent(bond.type)) return order < 0 ? -1 : 0.6
  return Math.max(-1, Math.min(1, order / 3))
}

function clampUnit(value: number): number {
  return Math.max(-1, Math.min(1, value))
}

function resolveElement(symbol: string): Element | undefined {
  return elementsBySymbol.get(symbol)
}

export function scorePlausibility({ mix, oxidation, bonding }: PlausibilityInput): PlausibilityResult {
  const entries = normalizeMix(mix).entries
  const warnings: EngineWarning[] = []
  const factors: SuccessFactor[] = []

  const addFactor = (id: string, label: string, weight: number, value: number, detail: string) => {
    const factor = clampUnit(value)
    factors.push({ id, label, weight, contribution: weight * factor, detail })
  }

  // 1. Charge balance.
  const netCharge = oxidation.netCharge
  addFactor(
    'charge-balance',
    'Charge balance',
    WEIGHTS.chargeBalance,
    netCharge === 0 ? 1 : -Math.min(1, Math.abs(netCharge) / 4),
    netCharge === 0
      ? 'The assigned oxidation states add up to a neutral formula.'
      : `Net charge ${netCharge > 0 ? '+' : ''}${netCharge}: the states cannot make the formula neutral.`,
  )

  // 2. Octet satisfaction (only for atoms with a non-zero assigned state).
  const charged = oxidation.assignments.filter((assignment) => assignment.state !== 0)
  let octetHits = 0
  for (const assignment of charged) {
    const element = resolveElement(assignment.symbol)
    if (!element) continue
    if (NOBLE_COUNTS.has(electronsAfter(element, assignment.state))) octetHits++
  }
  const octetFraction = charged.length === 0 ? 0 : octetHits / charged.length
  addFactor(
    'octet',
    'Octet satisfaction',
    WEIGHTS.octet,
    charged.length === 0 ? 0 : 2 * octetFraction - 1,
    charged.length === 0
      ? 'No charged atoms, so there is no octet to satisfy.'
      : `${octetHits} of ${charged.length} charged atoms land on a noble-gas electron count.`,
  )

  // 3. Oxidation-state reliability (speculative assignments lower the score).
  const reliability =
    oxidation.assignments.length === 0
      ? 0
      : oxidation.assignments.filter((a) => a.confidence !== 'speculative').length /
        oxidation.assignments.length
  addFactor(
    'oxidation-reliability',
    'Oxidation-state reliability',
    WEIGHTS.oxidationReliability,
    oxidation.assignments.length === 0 ? 0 : 2 * reliability - 1,
    `${Math.round(reliability * 100)}% of the assigned states are observed for their element.`,
  )

  // 4. Bond health.
  const health =
    bonding.bonds.length === 0
      ? 0
      : bonding.bonds.reduce((sum, bond) => sum + bondHealth(bond), 0) / bonding.bonds.length
  addFactor(
    'bond-health',
    'Bond strength',
    WEIGHTS.bondHealth,
    health,
    bonding.bonds.length === 0
      ? 'No bonds: a single atom.'
      : `Average bond health across ${bonding.bonds.length} bonds (negative order counts against).`,
  )

  // 5. Data coverage - how much of the input is actually known.
  let known = 0
  let considered = 0
  for (const { symbol } of entries) {
    const element = resolveElement(symbol)
    if (!element) continue
    considered += 2
    if (element.electronegativityPauling !== null) known++
    if (element.covalentRadiusPm !== null) known++
  }
  const coverage = considered === 0 ? 0 : known / considered
  addFactor(
    'data-coverage',
    'Data coverage',
    WEIGHTS.dataCoverage,
    considered === 0 ? 0 : 2 * coverage - 1,
    `${known} of ${considered} needed element properties are known.`,
  )

  const weighted = factors.reduce((sum, factor) => sum + factor.contribution, 0)
  const score = Math.max(0, Math.min(1, (weighted + 1) / 2))
  const confidence = worstConfidence(
    ...oxidation.assignments.map((a) => a.confidence),
    ...bonding.bonds.map((b) => b.bondOrder.confidence),
  )

  // ---- Rule-violation warnings ------------------------------------------

  for (const assignment of oxidation.assignments) {
    const element = resolveElement(assignment.symbol)
    if (!element) continue
    const electrons = electronsAfter(element, assignment.state)

    if (element.period <= 2 && electrons > 8) {
      warnings.push({
        code: 'octet-violation',
        severity: 'caution',
        title: `${assignment.symbol}: expanded octet in period 2`,
        message: `${assignment.symbol} would carry ${electrons} valence electrons, but period-2 atoms cannot expand their octet.`,
        why: `The assigned state ${assignment.state > 0 ? '+' : ''}${assignment.state} leaves more than eight electrons in a shell that holds at most eight.`,
        changes: [
          {
            path: `oxidation.${assignment.symbol}.electrons`,
            label: `${assignment.symbol} valence electrons`,
            before: 8,
            after: electrons,
          },
        ],
      })
    }

    if ([2, 13].includes(element.group ?? -1) && electrons > 0 && electrons < 8) {
      warnings.push({
        code: 'electron-deficient',
        severity: 'info',
        title: `${assignment.symbol}: electron-deficient`,
        message: `${assignment.symbol} has ${electrons} valence electrons in this assignment - fewer than an octet.`,
        why: 'Group 2 and 13 elements often form electron-deficient compounds.',
        changes: [
          {
            path: `oxidation.${assignment.symbol}.electrons`,
            label: `${assignment.symbol} valence electrons`,
            before: 8,
            after: electrons,
          },
        ],
      })
    }

    if (element.radioactive) {
      warnings.push({
        code: 'radioactive-input',
        severity: 'info',
        title: `${assignment.symbol} is radioactive`,
        message: `${element.name} has no stable isotopes; any compound is short-lived or synthetic.`,
        why: 'The element is flagged radioactive in the dataset.',
        changes: [],
      })
    }

    if (!element.occursNaturally) {
      warnings.push({
        code: 'synthetic-only',
        severity: 'info',
        title: `${assignment.symbol} does not occur naturally`,
        message: `${element.name} is made in reactors or accelerators.`,
        why: 'The element is flagged synthetic in the dataset.',
        changes: [],
      })
    }
  }

  if (totalAtoms(mix) > 50) {
    warnings.push({
      code: 'high-stoichiometry',
      severity: 'info',
      title: `Large formula (${totalAtoms(mix)} atoms)`,
      message: 'Large combinations are evaluated, but each metric is more approximate.',
      why: 'More atoms means more electron bookkeeping and a wider error bar.',
      changes: [],
    })
  }

  return {
    plausibility: metric(
      Number(score.toFixed(3)),
      '',
      confidence,
      'weighted success factors',
      'ranking aid, not a probability',
    ),
    successFactors: factors,
    warnings,
  }
}
