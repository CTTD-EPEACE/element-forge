/**
 * Heuristic reaction progress (EF-40).
 *
 * A simple energy-path model between the reactant mix and the product:
 *
 *   reactants  0 kJ/mol
 *   transition peak = max(0, ΔH) + activation
 *   products   ΔH
 *
 * with a smooth (smooth-step) curve on both sides of the barrier. The
 * activation estimate grows with ionic character, bond order, refractory
 * material classes and - strongly - noble-gas-only mixes. The suggested
 * animation duration is tied to it. Everything is data (no functions), so the
 * profile survives JSON export.
 */

import type { Confidence } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { EngineEvaluation } from './evaluate'
import type { MaterialClass } from './types'

export const REACTION_STAGE_IDS = ['reactants', 'transition', 'products'] as const
export type ReactionStageId = (typeof REACTION_STAGE_IDS)[number]

export interface ReactionStage {
  id: ReactionStageId
  label: string
  /** Position on the 0..1 timeline. */
  progress: number
  /** Relative energy on the path (reactants = 0). */
  energyKjMol: number
  /** Cumulative enthalpy readout at this stage. */
  enthalpyKjMol: number
  /** Cumulative Gibbs-energy readout at this stage. */
  gibbsKjMol: number
  note: string
}

export interface ReactionCurvePoint {
  progress: number
  energyKjMol: number
}

export interface ReactionProfile {
  stages: ReactionStage[]
  /** Barrier above the higher endpoint, in kJ/mol. */
  activationKjMol: number
  /** Energy difference products - reactants (ΔH). */
  enthalpyKjMol: number
  endothermic: boolean
  /** Suggested animation length in seconds, tied to the activation estimate. */
  durationS: number
  /** Sampled energy curve for plotting. */
  curve: ReactionCurvePoint[]
  confidence: Confidence
}

const MATERIAL_ACTIVATION: Record<MaterialClass, number> = {
  metal: 25,
  alloy: 30,
  intermetallic: 40,
  salt: 35,
  acid: 15,
  base: 20,
  ceramic: 60,
  polymer: 25,
  'glass-former': 50,
  semiconductor: 45,
  insulator: 20,
  'inert-gas': 80,
  unknown: 40,
}

/** Position of the transition state on the timeline. */
export const TRANSITION_AT = 0.45

function smoothstep(t: number): number {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function buildReactionProfile(evaluation: EngineEvaluation): ReactionProfile {
  const enthalpy = evaluation.thermodynamics.metrics.enthalpyKjMol.value ?? 0
  const gibbs = evaluation.thermodynamics.metrics.gibbsKjMol.value ?? 0

  const ionic = evaluation.bonding.bonds
    .map((bond) => bond.ionicCharacter.value)
    .filter((value): value is number => value !== null)
  const maxIonic = ionic.length > 0 ? Math.max(...ionic) : 0

  const orders = evaluation.bonding.bonds
    .map((bond) => bond.bondOrder.value)
    .filter((order): order is number => order !== null)
  const averageOrder =
    orders.length > 0 ? orders.reduce((sum, order) => sum + order, 0) / orders.length : 1

  const nobleOnly =
    evaluation.mix.entries.length > 0 &&
    evaluation.mix.entries.every(
      (entry) => elementsBySymbol.get(entry.symbol)?.category === 'noble-gas',
    )

  let activation =
    35 +
    25 * (maxIonic / 100) +
    15 * Math.max(0, averageOrder - 1) +
    MATERIAL_ACTIVATION[evaluation.material.materialClass.value]
  if (nobleOnly) activation += 250
  if (evaluation.bonding.bonds.some((bond) => (bond.bondOrder.value ?? 1) < 0)) activation += 80
  activation = clamp(activation, 5, 500)

  const peak = Math.max(0, enthalpy) + activation
  const endothermic = enthalpy > 0

  const energyAt = (progress: number): number => {
    const p = Math.max(0, Math.min(1, progress))
    if (p <= TRANSITION_AT) return smoothstep(p / TRANSITION_AT) * peak
    return peak + smoothstep((p - TRANSITION_AT) / (1 - TRANSITION_AT)) * (enthalpy - peak)
  }

  const stages: ReactionStage[] = [
    {
      id: 'reactants',
      label: 'Reactants',
      progress: 0,
      energyKjMol: 0,
      enthalpyKjMol: 0,
      gibbsKjMol: 0,
      note: `${evaluation.formula} at rest, before any bond changes.`,
    },
    {
      id: 'transition',
      label: 'Transition state',
      progress: TRANSITION_AT,
      energyKjMol: Number(peak.toFixed(2)),
      enthalpyKjMol: Number(peak.toFixed(2)),
      gibbsKjMol: Number(peak.toFixed(2)),
      note: `Activated complex - the ${activation.toFixed(0)} kJ/mol barrier is being paid.`,
    },
    {
      id: 'products',
      label: 'Products',
      progress: 1,
      energyKjMol: Number(enthalpy.toFixed(2)),
      enthalpyKjMol: Number(enthalpy.toFixed(2)),
      gibbsKjMol: Number(gibbs.toFixed(2)),
      note: endothermic
        ? 'Products sit above the reactants - the reaction absorbs energy.'
        : 'Products sit below the reactants - the reaction releases energy.',
    },
  ]

  const curve: ReactionCurvePoint[] = Array.from({ length: 41 }, (_, index) => {
    const progress = index / 40
    return { progress, energyKjMol: Number(energyAt(progress).toFixed(2)) }
  })

  return {
    stages,
    activationKjMol: Number(activation.toFixed(2)),
    enthalpyKjMol: Number(enthalpy.toFixed(2)),
    endothermic,
    durationS: Number(clamp(1.5 + activation / 100, 1.5, 8).toFixed(2)),
    curve,
    confidence: evaluation.thermodynamics.metrics.gibbsKjMol.confidence,
  }
}
