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
  /** True when a researcher overrode the engine value at runtime. */
  overridden: boolean
  /** True for the single factor with the largest weighted shortfall. */
  limiting: boolean
}

/** Weighted score at or above this counts as a success. */
export const SUCCESS_THRESHOLD = 0.5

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

  const raw: Omit<FactorGauge, 'contribution' | 'limiting' | 'overridden'>[] = [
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

  return withLimiting(raw.map((factor) => ({ ...factor, overridden: false })))
}

/** Recompute contributions and the single limiting factor. */
function withLimiting(
  gauges: Omit<FactorGauge, 'limiting' | 'contribution'>[],
): FactorGauge[] {
  const shortfalls = gauges.map((gauge) => gauge.weight * (1 - gauge.value))
  let limitingIndex = 0
  shortfalls.forEach((shortfall, index) => {
    if (shortfall > shortfalls[limitingIndex]) limitingIndex = index
  })

  return gauges.map((gauge, index) => ({
    ...gauge,
    contribution: Number((gauge.weight * gauge.value).toFixed(3)),
    limiting: index === limitingIndex,
  }))
}

/** Weighted mean of the factor values (0..1). */
export function weightedFactorScore(gauges: FactorGauge[]): number {
  const totalWeight = gauges.reduce((sum, gauge) => sum + gauge.weight, 0)
  if (totalWeight === 0) return 0
  return gauges.reduce((sum, gauge) => sum + gauge.weight * gauge.value, 0) / totalWeight
}

export function verdictFor(
  score: number,
  threshold = SUCCESS_THRESHOLD,
): 'succeeds' | 'falls' {
  return score >= threshold ? 'succeeds' : 'falls'
}

/**
 * Apply runtime overrides and recompute contributions, the limiting factor and
 * the overridden markers.
 */
export function applyFactorOverrides(
  gauges: FactorGauge[],
  overrides: Partial<Record<FactorId, number>>,
): FactorGauge[] {
  return withLimiting(
    gauges.map((gauge) => {
      const override = overrides[gauge.id]
      return {
        ...gauge,
        value: override === undefined ? gauge.value : Math.max(0, Math.min(1, override)),
        overridden: override !== undefined,
      }
    }),
  )
}

/**
 * The exact value of one factor at which the weighted score reaches the
 * threshold, with every other factor held at its current value. `null` when
 * the factor cannot reach it even at 1.
 */
export function flipThreshold(
  gauges: FactorGauge[],
  factorId: FactorId,
  threshold = SUCCESS_THRESHOLD,
): number | null {
  const target = gauges.find((gauge) => gauge.id === factorId)
  if (!target || target.weight === 0) return null

  const totalWeight = gauges.reduce((sum, gauge) => sum + gauge.weight, 0)
  const others = gauges
    .filter((gauge) => gauge.id !== factorId)
    .reduce((sum, gauge) => sum + gauge.weight * gauge.value, 0)
  const required = (threshold * totalWeight - others) / target.weight

  if (required > 1 + 1e-9) return null
  return Number(Math.max(0, required).toFixed(3))
}
