/**
 * Synchronous engine entry point.
 *
 * Composes the rule modules into one evaluation. Later metric modules
 * (thermodynamics, structure, material class, ...) extend this result; it is
 * already everything the worker and the UI need today.
 */

import { classifyBonds, type BondResult } from './bonding'
import { buildConfidenceReport } from './confidence'
import { resolveConditions, type ExperimentConditions } from './conditions'
import { classifyElectronic, type ElectronicResult } from './electronic'
import { analyzeElectronShifts, type ElectronShiftAnalysis } from './electronShift'
import { buildExplanations } from './explain'
import { collectHazards } from './hazards'
import { createManifest, hashManifest, type RunManifest } from './manifest'
import { classifyMaterial, type MaterialResult } from './material'
import { stateBondingOverview } from './matterState'
import { formatMix, normalizeMix, type ElementMix } from './mix'
import { assignOxidationStates, type OxidationResult } from './oxidation'
import { scorePlausibility, type PlausibilityResult } from './plausibility'
import { analyzeReactivity, type ReactivityResult } from './reactivity'
import { assessReality, type RealityResult } from './reality'
import { analyzeStructure, type StructuralResult } from './structure'
import { computeThermodynamics, type ThermodynamicResult } from './thermodynamics'
import { findTriggers, type TriggerResult } from './triggers'
import { buildVerdict } from './verdict'
import type {
  ConfidenceReport,
  EngineOptions,
  EngineWarning,
  Explanation,
  HazardReport,
  StateBondingOverview,
  VerdictReconciliation,
} from './types'

export interface EngineEvaluation {
  mix: ElementMix
  /** Hill-style formula, e.g. "H2O". */
  formula: string
  /** Conditions this run was evaluated at (EF-39). */
  conditions: ExperimentConditions
  /** Reproducibility manifest and its stable hash (EF-39 / EF-43). */
  manifest: RunManifest
  runId: string
  oxidation: OxidationResult
  bonding: BondResult
  electronShifts: ElectronShiftAnalysis
  structure: StructuralResult
  material: MaterialResult
  /** Bonding in each state of matter (solid / liquid / gas / plasma). */
  stateBonding: StateBondingOverview
  electronic: ElectronicResult
  reactivity: ReactivityResult
  thermodynamics: ThermodynamicResult
  plausibility: PlausibilityResult
  /** Informational hazard flags with severity and the permanent disclaimer (EF-23). */
  hazards: HazardReport
  /** Circumstance triggers (water, air, heat, ...) (EF-65). */
  triggers: TriggerResult
  /** Aggregate confidence, nearest known analog and provenance (EF-24). */
  confidence: ConfidenceReport
  /** Reality-check verdict, resources and required conditions (EF-64). */
  reality: RealityResult
  /** Chemistry verdict reconciled with reality (EF-67). */
  verdict: VerdictReconciliation
  /** Rule, warning and metric explanations (EF-42). */
  explanations: Explanation[]
  /** All warnings from every stage, in stage order. */
  warnings: EngineWarning[]
}

export function evaluateMix(mix: ElementMix, options: EngineOptions = {}): EngineEvaluation {
  const conditions = resolveConditions(options.conditions)
  const oxidation = assignOxidationStates(mix, options.forcedOxidationStates)
  const bonding = classifyBonds(mix, oxidation.assignments)
  const electronShifts = analyzeElectronShifts({ mix, oxidation, bonding })
  const structure = analyzeStructure({ mix, oxidation, bonding })
  const material = classifyMaterial({
    mix,
    oxidation,
    bonding,
    conditions: { temperatureK: conditions.temperatureK, pressureKPa: conditions.pressureKPa },
  })
  const electronic = classifyElectronic({ mix, bonding, material })
  const stateBonding = stateBondingOverview({ material, bonding })
  const reactivity = analyzeReactivity({ mix, oxidation, bonding, material })
  const thermodynamics = computeThermodynamics({
    mix,
    oxidation,
    bonding,
    temperatureK: conditions.temperatureK,
  })
  const plausibility = scorePlausibility({ mix, oxidation, bonding })
  const hazards = collectHazards({ mix, material, reactivity })
  const triggers = findTriggers({ mix, reactivity, hazards, material })
  const confidence = buildConfidenceReport({
    mix,
    oxidation,
    bonding,
    structure,
    material,
    electronic,
    reactivity,
    hazards,
    thermodynamics,
    plausibility,
    forcedOxidationStates: options.forcedOxidationStates,
  })
  const reality = assessReality({
    mix,
    material,
    reactivity,
    thermodynamics,
    plausibility,
    confidence,
  })
  const verdict = buildVerdict({ plausibility, thermodynamics, reality, material })

  const manifest = createManifest(mix, conditions, options)
  const warnings: EngineWarning[] = [
    ...oxidation.warnings,
    ...bonding.warnings,
    ...electronShifts.warnings,
    ...thermodynamics.warnings,
    ...plausibility.warnings,
    ...material.warnings,
    ...electronic.warnings,
    ...reactivity.warnings,
    ...triggers.warnings,
    ...reality.warnings,
  ]
  const explanations = buildExplanations({
    warnings,
    materialRules: material.rules,
    metrics: [
      {
        id: 'gibbs',
        label: 'Gibbs energy',
        metric: thermodynamics.metrics.gibbsKjMol,
        category: 'thermodynamics',
      },
      { id: 'density', label: 'Density', metric: material.densityGcm3, category: 'material' },
      { id: 'band-gap', label: 'Band gap', metric: electronic.bandGapEv, category: 'material' },
      {
        id: 'reactivity',
        label: 'Reactivity index',
        metric: reactivity.reactivityIndex,
        category: 'reactivity',
      },
      {
        id: 'resource-availability',
        label: 'Resource availability',
        metric: reality.resourceAvailability,
        category: 'reality',
      },
      {
        id: 'plausibility',
        label: 'Plausibility',
        metric: plausibility.plausibility,
        category: 'confidence',
      },
    ],
  })

  return {
    mix: normalizeMix(mix),
    formula: formatMix(mix),
    conditions,
    manifest,
    runId: hashManifest(manifest),
    oxidation,
    bonding,
    electronShifts,
    structure,
    material,
    stateBonding,
    electronic,
    reactivity,
    thermodynamics,
    plausibility,
    hazards,
    triggers,
    confidence,
    reality,
    verdict,
    explanations,
    warnings,
  }
}
