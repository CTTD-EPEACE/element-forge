/**
 * Synchronous engine entry point.
 *
 * Composes the rule modules into one evaluation. Later metric modules
 * (thermodynamics, structure, material class, ...) extend this result; it is
 * already everything the worker and the UI need today.
 */

import { classifyBonds, type BondResult } from './bonding'
import { classifyElectronic, type ElectronicResult } from './electronic'
import { collectHazards } from './hazards'
import { classifyMaterial, type MaterialResult } from './material'
import { formatMix, normalizeMix, type ElementMix } from './mix'
import { assignOxidationStates, type OxidationResult } from './oxidation'
import { scorePlausibility, type PlausibilityResult } from './plausibility'
import { analyzeReactivity, type ReactivityResult } from './reactivity'
import { analyzeStructure, type StructuralResult } from './structure'
import { computeThermodynamics, type ThermodynamicResult } from './thermodynamics'
import type { EngineOptions, EngineWarning, HazardReport } from './types'

export interface EngineEvaluation {
  mix: ElementMix
  /** Hill-style formula, e.g. "H2O". */
  formula: string
  oxidation: OxidationResult
  bonding: BondResult
  structure: StructuralResult
  material: MaterialResult
  electronic: ElectronicResult
  reactivity: ReactivityResult
  thermodynamics: ThermodynamicResult
  plausibility: PlausibilityResult
  /** Informational hazard flags with severity and the permanent disclaimer (EF-23). */
  hazards: HazardReport
  /** All warnings from every stage, in stage order. */
  warnings: EngineWarning[]
}

export function evaluateMix(mix: ElementMix, options: EngineOptions = {}): EngineEvaluation {
  const oxidation = assignOxidationStates(mix, options.forcedOxidationStates)
  const bonding = classifyBonds(mix, oxidation.assignments)
  const structure = analyzeStructure({ mix, oxidation, bonding })
  const material = classifyMaterial({ mix, oxidation, bonding })
  const electronic = classifyElectronic({ mix, bonding, material })
  const reactivity = analyzeReactivity({ mix, oxidation, bonding, material })
  const thermodynamics = computeThermodynamics({ mix, oxidation, bonding })
  const plausibility = scorePlausibility({ mix, oxidation, bonding })
  const hazards = collectHazards({ mix, material, reactivity })

  return {
    mix: normalizeMix(mix),
    formula: formatMix(mix),
    oxidation,
    bonding,
    structure,
    material,
    electronic,
    reactivity,
    thermodynamics,
    plausibility,
    hazards,
    warnings: [
      ...oxidation.warnings,
      ...bonding.warnings,
      ...thermodynamics.warnings,
      ...plausibility.warnings,
      ...material.warnings,
      ...electronic.warnings,
      ...reactivity.warnings,
    ],
  }
}
