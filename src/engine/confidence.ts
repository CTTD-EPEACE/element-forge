/**
 * Confidence model, nearest-analog fallback and provenance (EF-24).
 *
 * Rather than one number, every result carries:
 *
 * - an aggregate confidence built from all metric confidences: the weakest
 *   link, then downgraded when coverage (how many metrics produced a value) is
 *   low. This keeps "we know little" from looking like "we know it well".
 * - the nearest known analog in normalised property space, so an unknown
 *   result can still say which known substance it resembles and in what.
 * - a provenance list: dataset version, engine version, rules that fired,
 *   models used and which values were interpolated.
 *
 * Everything is deterministic: the same evaluation always yields the same
 * report.
 */

import type { Confidence } from '../data/element'
import { elementDataset, elementsBySymbol } from '../data/elements'
import type { BondResult } from './bonding'
import type { ElectronicResult } from './electronic'
import type { MaterialResult } from './material'
import { worstConfidence } from './metric'
import { normalizeMix, totalAtoms, type ElementMix } from './mix'
import type { OxidationResult } from './oxidation'
import type { PlausibilityResult } from './plausibility'
import type { ReactivityResult } from './reactivity'
import type { StructuralResult } from './structure'
import type { ThermodynamicResult } from './thermodynamics'
import type {
  AnalogProperty,
  ConfidenceEntry,
  ConfidenceReport,
  ConfidenceSummary,
  HazardReport,
  NearestAnalog,
  ProvenanceEntry,
  ProvenanceReport,
} from './types'

/** Version reported in every provenance record. */
export const ENGINE_VERSION = '0.1.0'

export interface ConfidenceInput {
  mix: ElementMix
  oxidation: OxidationResult
  bonding: BondResult
  structure: StructuralResult
  material: MaterialResult
  electronic: ElectronicResult
  reactivity: ReactivityResult
  hazards: HazardReport
  thermodynamics: ThermodynamicResult
  plausibility: PlausibilityResult
  forcedOxidationStates?: Record<string, number>
}

const CONFIDENCE_ORDER: readonly Confidence[] = [
  'measured',
  'derived',
  'interpolated',
  'speculative',
  'unknown',
]

/* -------------------------------------------------------------------------- */
/* Aggregate confidence                                                       */
/* -------------------------------------------------------------------------- */

function confidenceEntries(input: ConfidenceInput): ConfidenceEntry[] {
  const entries: ConfidenceEntry[] = []
  const add = (id: string, label: string, confidence: Confidence, known = true) =>
    entries.push({ id, label, confidence, known })

  add(
    'oxidation',
    'Oxidation states',
    worstConfidence(...input.oxidation.assignments.map((assignment) => assignment.confidence)),
    input.oxidation.assignments.length > 0,
  )
  add(
    'bonding',
    'Bond classification',
    worstConfidence(...input.bonding.bonds.map((bond) => bond.bondOrder.confidence)),
    input.bonding.bonds.length > 0,
  )
  add(
    'geometry',
    'Molecular geometry',
    input.structure.geometry.confidence,
    input.structure.geometry.shape !== 'unknown',
  )
  add(
    'material-class',
    'Material class',
    input.material.materialClass.confidence,
    input.material.materialClass.value !== 'unknown',
  )
  add('phase', 'Phase', input.material.phase.confidence, input.material.phase.value !== 'unknown')
  add(
    'density',
    'Density',
    input.material.densityGcm3.confidence,
    input.material.densityGcm3.value !== null,
  )
  add(
    'hardness',
    'Hardness',
    input.material.hardnessMohs.confidence,
    input.material.hardnessMohs.value !== null,
  )
  add(
    'conductivity',
    'Conductivity',
    input.electronic.conductivity.confidence,
    input.electronic.conductivity.value !== 'unknown',
  )
  add('band-gap', 'Band gap', input.electronic.bandGapEv.confidence, input.electronic.bandGapEv.value !== null)
  add(
    'magnetism',
    'Magnetism',
    input.electronic.magnetism.confidence,
    input.electronic.magnetism.value !== 'unknown',
  )
  add('color', 'Colour', input.electronic.color.confidence)
  add(
    'transparency',
    'Transparency',
    input.electronic.transparency.confidence,
    input.electronic.transparency.value !== 'unknown',
  )
  add(
    'refractive-index',
    'Refractive index',
    input.electronic.refractiveIndex.confidence,
    input.electronic.refractiveIndex.value !== null,
  )
  add(
    'absorption-edge',
    'Absorption edge',
    input.electronic.absorptionEdgeNm.confidence,
    input.electronic.absorptionEdgeNm.value !== null,
  )
  add(
    'fluorescence',
    'Fluorescence hint',
    input.electronic.fluorescence.confidence,
    input.electronic.fluorescence.value !== 'unknown',
  )
  add(
    'piezoelectric',
    'Piezoelectric hint',
    input.electronic.piezoelectric.confidence,
    input.electronic.piezoelectric.value !== 'unknown',
  )
  add(
    'reactivity-index',
    'Reactivity index',
    input.reactivity.reactivityIndex.confidence,
    input.reactivity.reactivityIndex.value !== null,
  )
  add(
    'redox',
    'Redox character',
    input.reactivity.redox.confidence,
    input.reactivity.redox.value !== 'unknown',
  )
  add(
    'acid-base',
    'Acid/base character',
    input.reactivity.acidBase.confidence,
    input.reactivity.acidBase.value !== 'unknown',
  )
  add(
    'catalysis',
    'Catalytic potential',
    input.reactivity.catalyticPotential.confidence,
    input.reactivity.catalyticPotential.value !== null,
  )
  add(
    'corrosion',
    'Corrosion resistance',
    input.reactivity.corrosionResistance.confidence,
    input.reactivity.corrosionResistance.value !== null,
  )
  add(
    'hazard-flags',
    'Hazard flags',
    input.hazards.flags.length === 0
      ? 'derived'
      : worstConfidence(...input.hazards.flags.map((flag) => flag.confidence)),
  )
  add(
    'thermodynamics',
    'Thermodynamics',
    worstConfidence(
      ...Object.values(input.thermodynamics.metrics).map((metricValue) => metricValue.confidence),
    ),
  )
  add(
    'plausibility',
    'Plausibility',
    input.plausibility.plausibility.confidence,
    input.plausibility.plausibility.value !== null,
  )
  return entries
}

/** Downgrade `weakest` by `steps` levels, never past `unknown`. */
function downgrade(weakest: Confidence, steps: number): Confidence {
  const index = CONFIDENCE_ORDER.indexOf(weakest)
  return CONFIDENCE_ORDER[Math.min(CONFIDENCE_ORDER.length - 1, index + steps)]
}

export function summarizeConfidence(entries: ConfidenceEntry[]): ConfidenceSummary {
  const known = entries.filter((entry) => entry.known)
  const weakest = worstConfidence(...known.map((entry) => entry.confidence))
  const coverage = entries.length === 0 ? 0 : known.length / entries.length

  const steps = coverage >= 0.8 ? 0 : coverage >= 0.6 ? 1 : coverage >= 0.4 ? 2 : 3
  const aggregate = entries.length === 0 ? 'unknown' : downgrade(weakest, steps)

  const missing = entries.filter((entry) => !entry.known).map((entry) => entry.label)
  const parts = [
    `${known.length} of ${entries.length} metrics produced a value (coverage ${Math.round(coverage * 100)}%)`,
    `the weakest link is ${weakest}`,
  ]
  if (steps > 0) parts.push(`low coverage lowers the aggregate by ${steps} step${steps === 1 ? '' : 's'}`)
  parts.push(`aggregate confidence is ${aggregate}`)
  if (missing.length > 0) {
    parts.push(`missing: ${missing.slice(0, 6).join(', ')}${missing.length > 6 ? '…' : ''}`)
  }

  return {
    weakest,
    coverage: Number(coverage.toFixed(3)),
    aggregate,
    entries,
    explanation: `${parts.join('; ')}.`,
  }
}

/* -------------------------------------------------------------------------- */
/* Nearest known analog                                                       */
/* -------------------------------------------------------------------------- */

interface AnalogCandidate {
  id: string
  label: string
  properties: Record<string, number>
}

/**
 * Approximate textbook properties of well-known substances. They exist only to
 * give an unknown combination something comparable to point at.
 */
const ANALOG_CORPUS: AnalogCandidate[] = [
  {
    id: 'water',
    label: 'H2O (water)',
    properties: { atoms: 3, distinct: 2, averageElectronegativity: 2.82, electronegativitySpread: 1.24, averageValenceElectrons: 4, averageAtomicMass: 6.01, averageBondOrder: 1, ionicCharacter: 32, density: 1, bandGap: 8.5, reactivity: 0.35 },
  },
  {
    id: 'salt',
    label: 'NaCl (table salt)',
    properties: { atoms: 2, distinct: 2, averageElectronegativity: 2.05, electronegativitySpread: 2.23, averageValenceElectrons: 4, averageAtomicMass: 29.22, averageBondOrder: 1, ionicCharacter: 71, density: 2.16, bandGap: 8.5, reactivity: 0.5 },
  },
  {
    id: 'methane',
    label: 'CH4 (methane)',
    properties: { atoms: 5, distinct: 2, averageElectronegativity: 2.55, electronegativitySpread: 0.35, averageValenceElectrons: 4, averageAtomicMass: 3.21, averageBondOrder: 1, ionicCharacter: 4, density: 0.00066, bandGap: 8.8, reactivity: 0.4 },
  },
  {
    id: 'ammonia',
    label: 'NH3 (ammonia)',
    properties: { atoms: 4, distinct: 2, averageElectronegativity: 2.82, electronegativitySpread: 0.84, averageValenceElectrons: 5, averageAtomicMass: 4.53, averageBondOrder: 1, ionicCharacter: 19, density: 0.00073, bandGap: 6.5, reactivity: 0.45 },
  },
  {
    id: 'carbon-dioxide',
    label: 'CO2',
    properties: { atoms: 3, distinct: 2, averageElectronegativity: 2.99, electronegativitySpread: 0.89, averageValenceElectrons: 5.33, averageAtomicMass: 14.67, averageBondOrder: 2, ionicCharacter: 11, density: 0.0019, bandGap: 7, reactivity: 0.35 },
  },
  {
    id: 'silica',
    label: 'SiO2 (silica)',
    properties: { atoms: 3, distinct: 2, averageElectronegativity: 2.63, electronegativitySpread: 1.54, averageValenceElectrons: 4, averageAtomicMass: 20.03, averageBondOrder: 1, ionicCharacter: 54, density: 2.65, bandGap: 9, reactivity: 0.35 },
  },
  {
    id: 'iron',
    label: 'Fe (iron)',
    properties: { atoms: 1, distinct: 1, averageElectronegativity: 1.83, electronegativitySpread: 0, averageValenceElectrons: 8, averageAtomicMass: 55.85, averageBondOrder: 1, ionicCharacter: 0, density: 7.87, bandGap: 0, reactivity: 0.3 },
  },
  {
    id: 'copper',
    label: 'Cu (copper)',
    properties: { atoms: 1, distinct: 1, averageElectronegativity: 1.9, electronegativitySpread: 0, averageValenceElectrons: 11, averageAtomicMass: 63.55, averageBondOrder: 1, ionicCharacter: 0, density: 8.96, bandGap: 0, reactivity: 0.25 },
  },
  {
    id: 'oxygen',
    label: 'O2 (oxygen)',
    properties: { atoms: 2, distinct: 1, averageElectronegativity: 3.44, electronegativitySpread: 0, averageValenceElectrons: 6, averageAtomicMass: 16, averageBondOrder: 2, ionicCharacter: 0, density: 0.00143, bandGap: 5, reactivity: 0.4 },
  },
  {
    id: 'helium',
    label: 'He (helium)',
    properties: { atoms: 1, distinct: 1, averageValenceElectrons: 2, averageAtomicMass: 4, averageBondOrder: 1, ionicCharacter: 0, density: 0.00018, bandGap: 24.6, reactivity: 0.05 },
  },
]

/** Rough spread of each property, used to normalise distances. */
const PROPERTY_SCALES: Record<string, number> = {
  atoms: 12,
  distinct: 5,
  averageElectronegativity: 1.8,
  electronegativitySpread: 2.2,
  averageValenceElectrons: 5,
  averageAtomicMass: 60,
  averageBondOrder: 1.5,
  ionicCharacter: 80,
  density: 8,
  bandGap: 10,
  reactivity: 1,
}

function queryProperties(input: ConfidenceInput): Record<string, number> {
  if (normalizeMix(input.mix).entries.length === 0) return {}

  const properties: Record<string, number> = {
    atoms: totalAtoms(input.mix),
    distinct: normalizeMix(input.mix).entries.length,
  }

  let enSum = 0
  let enWeight = 0
  let valenceSum = 0
  let massSum = 0
  let atomWeight = 0
  const enValues: number[] = []

  for (const entry of normalizeMix(input.mix).entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (!element) continue
    atomWeight += entry.count
    valenceSum += entry.count * element.valenceElectrons
    massSum += entry.count * element.atomicMassU
    if (element.electronegativityPauling !== null) {
      enSum += entry.count * element.electronegativityPauling
      enWeight += entry.count
      enValues.push(element.electronegativityPauling)
    }
  }

  if (enWeight > 0) {
    properties.averageElectronegativity = enSum / enWeight
    properties.electronegativitySpread = Math.max(...enValues) - Math.min(...enValues)
  }
  if (atomWeight > 0) {
    properties.averageValenceElectrons = valenceSum / atomWeight
    properties.averageAtomicMass = massSum / atomWeight
  }

  const orders = input.bonding.bonds
    .map((bond) => bond.bondOrder.value)
    .filter((order): order is number => order !== null)
  if (orders.length > 0) {
    properties.averageBondOrder = orders.reduce((sum, order) => sum + order, 0) / orders.length
  }
  const ionic = input.bonding.bonds
    .map((bond) => bond.ionicCharacter.value)
    .filter((character): character is number => character !== null)
  if (ionic.length > 0) properties.ionicCharacter = Math.max(...ionic)

  if (input.material.densityGcm3.value !== null) properties.density = input.material.densityGcm3.value
  if (input.electronic.bandGapEv.value !== null) properties.bandGap = input.electronic.bandGapEv.value
  if (input.reactivity.reactivityIndex.value !== null) {
    properties.reactivity = input.reactivity.reactivityIndex.value
  }
  return properties
}

export function findNearestAnalog(
  query: Record<string, number>,
  candidates: AnalogCandidate[] = ANALOG_CORPUS,
): NearestAnalog | null {
  let best: NearestAnalog | null = null

  for (const candidate of candidates) {
    const shared: AnalogProperty[] = []
    for (const [property, queryValue] of Object.entries(query)) {
      const candidateValue = candidate.properties[property]
      if (candidateValue === undefined) continue
      const scale = PROPERTY_SCALES[property] ?? 1
      shared.push({
        property,
        query: Number(queryValue.toFixed(3)),
        candidate: candidateValue,
        delta: Number((Math.abs(queryValue - candidateValue) / scale).toFixed(4)),
      })
    }
    if (shared.length === 0) continue

    const distance = Math.sqrt(
      shared.reduce((sum, property) => sum + property.delta ** 2, 0) / shared.length,
    )
    shared.sort((a, b) => a.delta - b.delta || a.property.localeCompare(b.property))

    if (
      !best ||
      distance < best.distance ||
      (distance === best.distance && candidate.id < best.id)
    ) {
      best = {
        id: candidate.id,
        label: candidate.label,
        distance: Number(distance.toFixed(4)),
        properties: shared,
      }
    }
  }

  return best
}

/* -------------------------------------------------------------------------- */
/* Provenance                                                                 */
/* -------------------------------------------------------------------------- */

function buildProvenance(
  input: ConfidenceInput,
  entries: ConfidenceEntry[],
): ProvenanceReport {
  const provenance: ProvenanceEntry[] = []
  const add = (
    id: string,
    label: string,
    kind: ProvenanceEntry['kind'],
    detail: string,
  ) => provenance.push({ id, label, kind, detail })

  add(
    'dataset',
    'Element dataset',
    'dataset',
    `${elementDataset.elements.length} elements, dataset version ${elementDataset.version}`,
  )
  add('thermodynamics', 'Thermodynamics', 'model', 'bond-energy and particle-entropy heuristic')
  add(
    'plausibility',
    'Plausibility',
    'model',
    'weighted success factors - a ranking aid, not a probability',
  )

  for (const rule of input.material.rules.slice(0, 8)) {
    add(`material:${rule.id}`, `Material rule ${rule.id}`, 'rule', rule.description)
  }
  add('electronic:conductivity', 'Conductivity', 'rule', input.electronic.conductivity.source)
  add('electronic:magnetism', 'Magnetism', 'rule', input.electronic.magnetism.source)
  add('electronic:color', 'Colour', 'rule', input.electronic.color.source)
  add('reactivity:redox', 'Redox character', 'rule', input.reactivity.redox.source)
  add('reactivity:acid-base', 'Acid/base character', 'rule', input.reactivity.acidBase.source)
  for (const hint of input.reactivity.incompatibilities) {
    add(
      `incompatibility:${hint.id}`,
      `Incompatibility with ${hint.trigger}`,
      'rule',
      `${hint.message} (${hint.source})`,
    )
  }
  for (const flag of input.hazards.flags) {
    add(`hazard:${flag.id}`, `Hazard: ${flag.label}`, 'dataset', flag.message)
  }

  const interpolationSources = new Set(
    entries
      .filter((entry) => entry.known && entry.confidence === 'interpolated')
      .map((entry) => entry.label),
  )
  for (const label of interpolationSources) {
    add(
      `interpolation:${label}`,
      `Interpolated: ${label}`,
      'interpolation',
      'estimated from periodic trends and nearest neighbours, not measured',
    )
  }

  if (input.forcedOxidationStates && Object.keys(input.forcedOxidationStates).length > 0) {
    add(
      'forced-oxidation',
      'Forced oxidation states',
      'rule',
      `user-forced: ${Object.entries(input.forcedOxidationStates)
        .map(([symbol, state]) => `${symbol}${state >= 0 ? '+' : ''}${state}`)
        .join(', ')}`,
    )
  }

  return {
    engineVersion: ENGINE_VERSION,
    datasetVersion: elementDataset.version,
    entries: provenance,
  }
}

/* -------------------------------------------------------------------------- */
/* Entry point                                                                */
/* -------------------------------------------------------------------------- */

export function buildConfidenceReport(input: ConfidenceInput): ConfidenceReport {
  const entries = confidenceEntries(input)
  const summary = summarizeConfidence(entries)
  const nearestAnalog = findNearestAnalog(queryProperties(input))

  if (nearestAnalog) {
    const closest = nearestAnalog.properties
      .slice(0, 3)
      .map((property) => property.property)
      .join(', ')
    summary.explanation += ` Nearest known analog: ${nearestAnalog.label} (closest in ${closest}).`
  }

  return {
    summary,
    nearestAnalog,
    provenance: buildProvenance(input, entries),
  }
}
