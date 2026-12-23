/**
 * Weighted success / failure factors (EF-66).
 *
 * Five gauges, each 0..1, derived from engine metrics - never hard-coded:
 *
 * - energy:     ΔG normalised (negative is favourable)
 * - resources:  Earth-abundance availability (EF-64)
 * - conditions: process-condition severity from EF-64
 * - stability:  ΔG plus corrosion resistance
 * - safety:     worst hazard severity (EF-23)
 *
 * The limiting factor is the one with the largest weighted shortfall
 * `weight * (1 - value)`, i.e. where the combination "falls".
 */

import type { Confidence } from '../data/element'
import type { EngineEvaluation } from '../engine/evaluate'
import type { HazardSeverity } from '../engine/types'

export const FACTOR_IDS = ['energy', 'resources', 'conditions', 'stability', 'safety'] as const
export type FactorId = (typeof FACTOR_IDS)[number]

export interface FactorGauge {
  id: FactorId
  label: string
  /** 0..1 - higher is better. */
  value: number
  weight: number
  /** weight * value. */
  contribution: number
  confidence: Confidence
  detail: string
  /** True for the single factor with the largest weighted shortfall. */
  limiting: boolean
}

const FACTOR_WEIGHTS: Record<FactorId, number> = {
  energy: 0.25,
  resources: 0.2,
  conditions: 0.2,
  stability: 0.2,
  safety: 0.15,
}

const SAFETY_SCORE: Record<HazardSeverity, number> = {
  info: 1,
  caution: 0.7,
  danger: 0.4,
  extreme: 0.15,
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

export function buildFactorGauges(evaluation: EngineEvaluation): FactorGauge[] {
  const gibbs = evaluation.thermodynamics.metrics.gibbsKjMol.value
  const energy = gibbs === null ? 0.5 : clamp01(0.5 - gibbs / 200)

  const resources = evaluation.reality.resourceAvailability.value ?? 0.5
  const conditions =
    evaluation.reality.factors.find((factor) => factor.id === 'conditions')?.value ?? 0.5
  const corrosion = evaluation.reactivity.corrosionResistance.value ?? 0.5
  const stability = clamp01(0.6 * energy + 0.4 * corrosion)
  const safety = SAFETY_SCORE[evaluation.hazards.overallSeverity]

  const raw: Omit<FactorGauge, 'contribution' | 'limiting'>[] = [
    {
      id: 'energy',
      label: 'Energy',
      value: energy,
      weight: FACTOR_WEIGHTS.energy,
      confidence: evaluation.thermodynamics.metrics.gibbsKjMol.confidence,
      detail: gibbs === null ? 'no ΔG estimate' : `ΔG = ${gibbs} kJ/mol`,
    },
    {
      id: 'resources',
      label: 'Resources',
      value: resources,
      weight: FACTOR_WEIGHTS.resources,
      confidence: evaluation.reality.resourceAvailability.confidence,
      detail:
        evaluation.reality.limitingElements.length > 0
          ? `limiting: ${evaluation.reality.limitingElements.join(', ')}`
          : 'inputs are relatively available',
    },
    {
      id: 'conditions',
      label: 'Conditions',
      value: conditions,
      weight: FACTOR_WEIGHTS.conditions,
      confidence: 'speculative',
      detail: `needs about ${evaluation.reality.circumstances.temperatureK.value ?? '?'} K in ${
        evaluation.reality.circumstances.environment ?? 'unknown conditions'
      }`,
    },
    {
      id: 'stability',
      label: 'Stability',
      value: stability,
      weight: FACTOR_WEIGHTS.stability,
      confidence: evaluation.reactivity.corrosionResistance.confidence,
      detail: `corrosion resistance ${corrosion.toFixed(2)}`,
    },
    {
      id: 'safety',
      label: 'Safety',
      value: safety,
      weight: FACTOR_WEIGHTS.safety,
      confidence: evaluation.hazards.flags.length > 0 ? 'derived' : 'unknown',
      detail: `worst hazard: ${evaluation.hazards.overallSeverity}`,
    },
  ]

  const shortfalls = raw.map((factor) => factor.weight * (1 - factor.value))
  let limitingIndex = 0
  shortfalls.forEach((shortfall, index) => {
    if (shortfall > shortfalls[limitingIndex]) limitingIndex = index
  })

  return raw.map((factor, index) => ({
    ...factor,
    contribution: Number((factor.weight * factor.value).toFixed(3)),
    limiting: index === limitingIndex,
  }))
}
