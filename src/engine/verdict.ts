/**
 * Virtual-vs-reality reconciliation (EF-67).
 *
 * The chemistry side asks "is this plausible and thermodynamically sensible?",
 * the reality side asks "could it exist on Earth or be made?". This module
 * puts the two verdicts side by side, flags a mismatch and - every time -
 * explains it with concrete reasons (scarcity, conditions, cost, unknown
 * class). The narrative is plain text so it travels into exports and reports.
 */

import type { MaterialResult } from './material'
import { worstConfidence } from './metric'
import type { PlausibilityResult } from './plausibility'
import type { RealityResult } from './reality'
import type { ThermodynamicResult } from './thermodynamics'
import type { VerdictReconciliation } from './types'

export interface VerdictInput {
  plausibility: PlausibilityResult
  thermodynamics: ThermodynamicResult
  reality: RealityResult
  material: MaterialResult
}

export function buildVerdict({
  plausibility,
  thermodynamics,
  reality,
  material,
}: VerdictInput): VerdictReconciliation {
  const score = plausibility.plausibility.value ?? 0
  const gibbs = thermodynamics.metrics.gibbsKjMol.value
  const stable = gibbs !== null && gibbs < 0

  const chemistryPositive = score >= 0.45 && (gibbs === null || gibbs < 50)
  const chemistry = chemistryPositive
    ? stable
      ? 'stable and plausible'
      : 'plausible'
    : 'implausible or unstable'
  const chemistryDetail = `plausibility ${score.toFixed(2)}${
    gibbs === null ? '' : `, ΔG = ${gibbs} kJ/mol`
  }`

  const realityPositive =
    reality.verdict.value === 'naturally-occurring' ||
    reality.verdict.value === 'lab-synthesizable'
  const mismatch = chemistryPositive !== realityPositive

  const reasons: string[] = []
  if (reality.limitingElements.length > 0) {
    reasons.push(`scarce inputs: ${reality.limitingElements.join(', ')}`)
  }
  if ((reality.resourceAvailability.value ?? 0) < 0.5) {
    reasons.push(`resource availability is only ${(reality.resourceAvailability.value ?? 0).toFixed(2)}`)
  }
  const temperature = reality.circumstances.temperatureK.value
  if (temperature !== null && temperature >= 1500) {
    reasons.push(`needs about ${temperature} K`)
  }
  if ((reality.costPressure.value ?? 0) > 0.6) {
    reasons.push(`high cost pressure (${(reality.costPressure.value ?? 0).toFixed(2)})`)
  }
  if (material.materialClass.value === 'unknown') {
    reasons.push('the material class is unknown')
  }
  if (mismatch && reasons.length === 0) {
    // Guarantee a concrete reason on every mismatch.
    reasons.push(
      `the reality check rates feasibility ${(reality.synthesisFeasibility.value ?? 0).toFixed(2)} (${reality.verdict.value})`,
    )
  }

  const narrative = `Virtual: ${chemistry} (${chemistryDetail}). Reality: ${
    reality.verdict.value
  } - ${reasons.length > 0 ? reasons.join('; ') : reality.explanation}.`

  return {
    chemistry,
    chemistryPositive,
    reality: reality.verdict.value,
    realityPositive,
    mismatch,
    reasons,
    narrative,
    confidence: worstConfidence(
      plausibility.plausibility.confidence,
      reality.verdict.confidence,
    ),
  }
}
