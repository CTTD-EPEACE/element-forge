/**
 * Reality and feasibility check (EF-64).
 *
 * Answers "could this exist on Earth, or be made?" from the data layer
 * (EF-63) and the engine estimates (EF-18, EF-20, EF-24):
 *
 * - Resource availability: abundance-weighted per element (crust, ocean and
 *   atmosphere, whichever is highest), penalised for radioactive, synthetic or
 *   critical-commodity inputs.
 * - Synthesis feasibility: a weighted sum of availability, energetics (ΔG),
 *   condition severity, catalyst availability and isotope availability.
 *   Superheavy inputs (Z >= 104) cap it at theoretical.
 * - Required conditions: estimated temperature, pressure, atmosphere, catalyst
 *   and energy input (exothermic vs endothermic).
 *
 * The verdict is naturally-occurring / lab-synthesizable / extreme-conditions /
 * theoretical, and every number comes with reasons, weights and confidence.
 * There is no randomness, so the same mix always gives the same check.
 */

import type { Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { MaterialResult } from './material'
import { categorical, metric } from './metric'
import { normalizeMix, type ElementMix } from './mix'
import type { PlausibilityResult } from './plausibility'
import type { ReactivityResult } from './reactivity'
import type { ThermodynamicResult } from './thermodynamics'
import type {
  ConfidenceReport,
  EngineWarning,
  MaterialClass,
  ReactionCircumstances,
  RealityCheck,
  RealityFactor,
  RealityVerdict,
} from './types'

export interface RealityInput {
  mix: ElementMix
  material: MaterialResult
  reactivity: ReactivityResult
  thermodynamics: ThermodynamicResult
  plausibility: PlausibilityResult
  confidence: ConfidenceReport
}

export interface RealityResult extends RealityCheck {
  warnings: EngineWarning[]
}

interface Fact {
  symbol: string
  count: number
  element: Element
}

/** Weights of the synthesis-feasibility factors (sum to 1). */
export const REALITY_WEIGHTS = {
  availability: 0.3,
  energetics: 0.2,
  conditions: 0.25,
  catalyst: 0.1,
  isotope: 0.15,
} as const

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** Map an abundance in ppm onto 0..1: 1e-6 ppm -> 0, 1 ppm -> 0.6, 1e6 ppm -> 1. */
function abundanceScore(ppm: number | null): number {
  if (ppm === null || ppm <= 0) return 0
  return clamp01((Math.log10(ppm) + 6) / 10)
}

function availabilityOf(element: Element): { score: number; detail: string } {
  if (element.synthetic) {
    return { score: 0.02, detail: `${element.symbol} is synthetic` }
  }

  const crust = abundanceScore(element.crustAbundancePpm)
  const ocean = abundanceScore(element.oceanAbundancePpm) * 0.85
  const atmosphere = abundanceScore(element.atmosphereAbundancePpm) * 0.9
  let score = Math.max(crust, ocean, atmosphere)
  const known = crust > 0 || ocean > 0 || atmosphere > 0

  if (element.radioactive) score *= 0.7
  if (element.commodity?.availability === 'critical') score *= 0.8
  if (element.commodity?.availability === 'scarce') score *= 0.9
  // An element with no published abundance is scarce, not absent.
  if (!known) score = Math.max(score, 0.05)

  return {
    score: clamp01(score),
    detail: `${element.symbol}: ${(score * 100).toFixed(0)}% availability${
      known ? '' : ' (no published abundance)'
    }`,
  }
}

function isotopeScore(element: Element): number {
  switch (element.isotopes.availability) {
    case 'common':
      return 1
    case 'trace':
      return 0.5
    case 'synthetic-only':
      return 0.1
    default:
      return 0.5
  }
}

function hasTransitionMetal(entries: Fact[]): boolean {
  return entries.some(({ element }) => element.category === 'transition-metal')
}

const CONDITION_SEVERITY: Record<MaterialClass, number> = {
  metal: 0.35,
  alloy: 0.4,
  intermetallic: 0.5,
  salt: 0.4,
  acid: 0.2,
  base: 0.3,
  ceramic: 0.6,
  polymer: 0.25,
  'glass-former': 0.55,
  semiconductor: 0.5,
  insulator: 0.15,
  'inert-gas': 0.8,
  unknown: 0.5,
}

function conditionSeverity(
  entries: Fact[],
  material: MaterialResult,
  reactivity: ReactivityResult,
): number {
  let severity = CONDITION_SEVERITY[material.materialClass.value]
  if (entries.some(({ element }) => element.synthetic)) severity += 0.3
  if (entries.some(({ element }) => element.radioactive)) severity += 0.15
  if (entries.some(({ element }) => element.atomicNumber >= 104)) severity += 0.3
  if (
    entries.length > 1 &&
    entries.some(({ element }) => element.category === 'noble-gas')
  ) {
    severity += 0.2
  }
  if (reactivity.incompatibilities.some((hint) => hint.severity === 'exotic')) severity += 0.1
  return clamp01(severity)
}

function estimateCircumstances(
  entries: Fact[],
  material: MaterialResult,
  reactivity: ReactivityResult,
  thermodynamics: ThermodynamicResult,
): ReactionCircumstances {
  const materialClass = material.materialClass.value
  const baseTemperature: Record<MaterialClass, number> = {
    metal: 1800,
    alloy: 1800,
    intermetallic: 2000,
    salt: 1200,
    acid: 350,
    base: 700,
    ceramic: 1800,
    polymer: 450,
    'glass-former': 1600,
    semiconductor: 1500,
    insulator: 400,
    'inert-gas': 1200,
    unknown: 800,
  }
  const temperature = baseTemperature[materialClass]

  const nobleGas = entries.some(({ element }) => element.category === 'noble-gas')
  const pressure = nobleGas && entries.length > 1 ? 1000 : 101.325

  const needsInertAtmosphere = reactivity.incompatibilities.some(
    (hint) => hint.trigger.includes('air') || hint.trigger === 'water',
  )
  const environment = needsInertAtmosphere
    ? 'inert / dry atmosphere'
    : material.phase.value === 'liquid'
      ? 'aqueous or solvent medium'
      : 'air'

  const catalyst = hasTransitionMetal(entries) ? 'transition-metal catalyst' : null

  const enthalpy = thermodynamics.metrics.enthalpyKjMol.value
  const energyInput =
    enthalpy === null
      ? 'energy input unknown'
      : enthalpy < -100
        ? 'exothermic - only initiation energy is needed'
        : enthalpy > 100
          ? 'endothermic - continuous energy input is needed'
          : 'near-thermoneutral - moderate energy input'

  return {
    temperatureK: metric(
      temperature,
      'K',
      'speculative',
      'material-class process-temperature heuristic',
    ),
    pressureKPa: metric(
      pressure,
      'kPa',
      'speculative',
      nobleGas && entries.length > 1
        ? 'high pressure helps force noble-gas reactions'
        : 'standard pressure; high-pressure routes exist',
    ),
    catalyst,
    environment,
    note: energyInput,
  }
}

function verdictOf(natural: number, feasibility: number): RealityVerdict {
  if (natural >= 0.5 && feasibility >= 0.6) return 'naturally-occurring'
  if (feasibility >= 0.45) return 'lab-synthesizable'
  if (feasibility >= 0.25) return 'extreme-conditions'
  return 'theoretical'
}

function estimateCostPressure(entries: Fact[], resource: number): number {
  const commodityPressure = (element: Element): number => {
    switch (element.commodity?.availability) {
      case 'abundant':
        return 0.1
      case 'moderate':
        return 0.4
      case 'scarce':
        return 0.7
      case 'critical':
        return 0.8
      case 'synthetic-only':
        return 0.95
      default:
        return element.synthetic ? 0.95 : 0.5
    }
  }
  const averageCommodity =
    entries.length === 0
      ? 0.5
      : entries.reduce(
          (sum, { count, element }) => sum + count * commodityPressure(element),
          0,
        ) / entries.reduce((sum, { count }) => sum + count, 0)

  return clamp01(0.5 * (1 - resource) + 0.5 * averageCommodity)
}

export function assessReality({
  mix,
  material,
  reactivity,
  thermodynamics,
  plausibility,
  confidence,
}: RealityInput): RealityResult {
  const entries: Fact[] = []
  for (const entry of normalizeMix(mix).entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (element) entries.push({ symbol: entry.symbol, count: entry.count, element })
  }

  const atoms = entries.reduce((sum, { count }) => sum + count, 0)
  const availability = entries.map(({ element }) => ({
    element,
    ...availabilityOf(element),
  }))
  const resourceAvailability =
    atoms === 0
      ? 0
      : entries.reduce((sum, { count, symbol }) => {
          const score = availability.find((item) => item.element.symbol === symbol)?.score ?? 0
          return sum + count * score
        }, 0) / atoms

  const limitingElements = [...availability]
    .filter((item) => item.score < 0.4)
    .sort((a, b) => a.score - b.score || a.element.symbol.localeCompare(b.element.symbol))
    .map((item) => item.element.symbol)

  const naturalAtoms = entries.reduce(
    (sum, { count, element }) => sum + (element.occursNaturally ? count : 0),
    0,
  )
  const naturalFraction = atoms === 0 ? 0 : naturalAtoms / atoms
  const plausibilityScore = plausibility.plausibility.value ?? 0.5
  const naturalOccurrence = clamp01(
    resourceAvailability * (0.4 + 0.6 * naturalFraction) * (0.7 + 0.3 * plausibilityScore),
  )

  const gibbs = thermodynamics.metrics.gibbsKjMol.value
  const energeticValue = gibbs === null ? 0.5 : clamp01(0.5 - gibbs / 200)

  const severity = conditionSeverity(entries, material, reactivity)
  const isotopeAvailability =
    atoms === 0
      ? 0
      : entries.reduce((sum, { count, element }) => sum + count * isotopeScore(element), 0) /
        atoms

  const factors: RealityFactor[] = []
  const addFactor = (id: string, label: string, weight: number, value: number, detail: string) => {
    const clamped = clamp01(value)
    factors.push({ id, label, weight, value: clamped, contribution: weight * clamped, detail })
  }

  addFactor(
    'availability',
    'Resource availability',
    REALITY_WEIGHTS.availability,
    resourceAvailability,
    limitingElements.length > 0
      ? `limiting inputs: ${limitingElements.join(', ')}`
      : 'all inputs are relatively available on Earth',
  )
  addFactor(
    'energetics',
    'Formation energetics',
    REALITY_WEIGHTS.energetics,
    energeticValue,
    gibbs === null
      ? 'no ΔG estimate'
      : `ΔG = ${gibbs} kJ/mol (${gibbs < 0 ? 'favourable' : 'unfavourable'})`,
  )
  addFactor(
    'conditions',
    'Condition severity',
    REALITY_WEIGHTS.conditions,
    1 - severity,
    `process severity ${severity.toFixed(2)} (temperature, atmosphere, synthetic inputs)`,
  )
  addFactor(
    'catalyst',
    'Catalyst availability',
    REALITY_WEIGHTS.catalyst,
    hasTransitionMetal(entries) ? 0.7 : 0.9,
    hasTransitionMetal(entries)
      ? 'a transition-metal catalyst is available'
      : 'no catalyst is expected to be necessary',
  )
  addFactor(
    'isotope',
    'Isotope availability',
    REALITY_WEIGHTS.isotope,
    isotopeAvailability,
    'mean of the elements’ isotope availability (common / trace / synthetic-only)',
  )

  const weighted = factors.reduce((sum, factor) => sum + factor.contribution, 0)
  const superheavy = entries.some(({ element }) => element.atomicNumber >= 104)
  const synthesisFeasibility =
    entries.length === 0 ? 0 : superheavy ? Math.min(weighted, 0.2) : weighted

  const circumstances = estimateCircumstances(entries, material, reactivity, thermodynamics)
  const verdict = verdictOf(naturalOccurrence, synthesisFeasibility)
  const reasons: string[] = []

  if (limitingElements.length > 0) {
    reasons.push(`Limiting inputs: ${limitingElements.join(', ')}`)
  } else if (entries.length > 0) {
    reasons.push('All inputs are relatively available on Earth')
  }
  const syntheticSymbols = entries
    .filter(({ element }) => element.synthetic)
    .map(({ symbol }) => symbol)
  if (syntheticSymbols.length > 0) {
    reasons.push(`Contains synthetic ${syntheticSymbols.join(', ')} - only made in reactors or accelerators`)
  }
  if (gibbs !== null) {
    reasons.push(
      `ΔG = ${gibbs} kJ/mol - formation is ${gibbs < 0 ? 'thermodynamically favourable' : 'thermodynamically uphill'}`,
    )
  }
  reasons.push(
    `Requires about ${circumstances.temperatureK.value ?? 'an unknown temperature'} K in ${
      circumstances.environment ?? 'unknown conditions'
    }`,
  )
  if (superheavy) reasons.push('A superheavy element (Z >= 104) makes this theoretical')

  const explanation = `Verdict: ${verdict}. ${reasons.join('; ')}.`

  const warnings: EngineWarning[] = []
  if (
    entries.some(
      ({ element }) =>
        element.crustAbundancePpm === null &&
        element.oceanAbundancePpm === null &&
        element.atmosphereAbundancePpm === null,
    )
  ) {
    warnings.push({
      code: 'missing-property',
      severity: 'info',
      title: 'Abundance data missing',
      message: 'At least one input has no published Earth abundance; it is assumed scarce.',
      why: 'Resource availability falls back to a low default when the data layer has no value.',
      changes: [],
    })
  }

  return {
    verdict: categorical(verdict, confidence.summary.aggregate, 'weighted reality factors', reasons.join('; ')),
    synthesisFeasibility: metric(
      Number(synthesisFeasibility.toFixed(3)),
      '',
      'speculative',
      'weighted reality factors',
      superheavy ? 'capped for superheavy inputs' : '0..1 feasibility estimate',
    ),
    naturalOccurrence: metric(
      Number(naturalOccurrence.toFixed(3)),
      '',
      'speculative',
      'abundance-weighted natural-occurrence likelihood',
    ),
    resourceAvailability: metric(
      Number(resourceAvailability.toFixed(3)),
      '',
      'interpolated',
      'abundance-weighted Earth availability (crust, ocean, atmosphere)',
    ),
    costPressure: metric(
      Number(estimateCostPressure(entries, resourceAvailability).toFixed(3)),
      '',
      'speculative',
      'scarcity and commodity-pressure heuristic',
    ),
    limitingElements,
    circumstances,
    factors,
    reasons,
    explanation,
    warnings,
  }
}
