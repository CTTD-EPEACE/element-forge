/**
 * Synchronous engine entry point.
 *
 * Composes the rule modules into one evaluation. Later metric modules
 * (thermodynamics, structure, material class, ...) extend this result; it is
 * already everything the worker and the UI need today.
 */

import { classifyBonds, type BondResult } from './bonding'
import { formatMix, normalizeMix, type ElementMix } from './mix'
import { assignOxidationStates, type OxidationResult } from './oxidation'
import { scorePlausibility, type PlausibilityResult } from './plausibility'
import type { EngineOptions, EngineWarning } from './types'

export interface EngineEvaluation {
  mix: ElementMix
  /** Hill-style formula, e.g. "H2O". */
  formula: string
  oxidation: OxidationResult
  bonding: BondResult
  plausibility: PlausibilityResult
  /** All warnings from every stage, in stage order. */
  warnings: EngineWarning[]
}

export function evaluateMix(mix: ElementMix, options: EngineOptions = {}): EngineEvaluation {
  const oxidation = assignOxidationStates(mix, options.forcedOxidationStates)
  const bonding = classifyBonds(mix, oxidation.assignments)
  const plausibility = scorePlausibility({ mix, oxidation, bonding })

  return {
    mix: normalizeMix(mix),
    formula: formatMix(mix),
    oxidation,
    bonding,
    plausibility,
    warnings: [...oxidation.warnings, ...bonding.warnings, ...plausibility.warnings],
  }
}
