/**
 * Baseline-vs-modified dual-run diff (EF-36).
 *
 * Compare two evaluations of the same mix - one before a user change, one
 * after - and report only what actually changed:
 *
 * - metric deltas (numeric, keeping unit and confidence; categorical changes
 *   keep both labels),
 * - added / removed bonds and changed bond orders,
 * - changed oxidation states,
 * - added / removed warnings.
 *
 * Identical evaluations always produce an empty diff; every list is sorted so
 * the diff itself is deterministic.
 */

import type { Confidence } from '../data/element'
import type { EngineEvaluation } from './evaluate'
import { worstConfidence } from './metric'
import type {
  EngineWarning,
  Metric,
  WarningCode,
  WarningSeverity,
} from './types'

export interface MetricDelta {
  /** Dotted path into the result, e.g. "thermodynamics.enthalpyKjMol". */
  path: string
  label: string
  before: number | string | null
  after: number | string | null
  /** Numeric change, only when both sides are numbers. */
  delta: number | null
  unit: string
  confidence: Confidence
}

export interface BondDelta {
  pair: [string, string]
  change: 'added' | 'removed' | 'order-changed'
  beforeOrder: number | null
  afterOrder: number | null
}

export interface OxidationDelta {
  symbol: string
  before: number | null
  after: number | null
}

export interface WarningDelta {
  code: WarningCode
  change: 'added' | 'removed'
  title: string
  severity: WarningSeverity
  /** Elements involved, when the warning knows them. */
  atoms: string[]
}

export interface EvaluationDiff {
  /** True when nothing changed at all. */
  empty: boolean
  metrics: MetricDelta[]
  bonds: BondDelta[]
  oxidation: OxidationDelta[]
  warnings: WarningDelta[]
  /** Human-readable summary lines. */
  summary: string[]
}

interface ValueEntry {
  label: string
  value: number | string | null
  unit: string
  confidence: Confidence
}

function metricEntry(label: string, metric: Metric): ValueEntry {
  return { label, value: metric.value, unit: metric.unit, confidence: metric.confidence }
}

function collectMetrics(evaluation: EngineEvaluation): Map<string, ValueEntry> {
  const metrics = new Map<string, ValueEntry>()
  const add = (path: string, label: string, metric: Metric) =>
    metrics.set(path, metricEntry(label, metric))

  for (const [key, value] of Object.entries(evaluation.thermodynamics.metrics)) {
    add(`thermodynamics.${key}`, `Thermodynamics ${key}`, value)
  }
  add('plausibility', 'Plausibility', evaluation.plausibility.plausibility)
  for (const [key, value] of Object.entries(evaluation.structure.metrics)) {
    add(`structure.${key}`, `Structure ${key}`, value)
  }
  add('material.density', 'Density', evaluation.material.densityGcm3)
  add('material.hardness', 'Hardness', evaluation.material.hardnessMohs)
  add('electronic.bandGap', 'Band gap', evaluation.electronic.bandGapEv)
  add('electronic.refractiveIndex', 'Refractive index', evaluation.electronic.refractiveIndex)
  add('electronic.absorptionEdge', 'Absorption edge', evaluation.electronic.absorptionEdgeNm)
  add('reactivity.index', 'Reactivity index', evaluation.reactivity.reactivityIndex)
  add('reactivity.catalysis', 'Catalytic potential', evaluation.reactivity.catalyticPotential)
  add('reactivity.corrosion', 'Corrosion resistance', evaluation.reactivity.corrosionResistance)
  add('reality.feasibility', 'Synthesis feasibility', evaluation.reality.synthesisFeasibility)
  add('reality.naturalOccurrence', 'Natural occurrence', evaluation.reality.naturalOccurrence)
  add('reality.resources', 'Resource availability', evaluation.reality.resourceAvailability)
  add('reality.cost', 'Cost pressure', evaluation.reality.costPressure)
  return metrics
}

function collectCategoricals(evaluation: EngineEvaluation): Map<string, ValueEntry> {
  const entries = new Map<string, ValueEntry>()
  const add = (path: string, label: string, value: string, confidence: Confidence) =>
    entries.set(path, { label, value, unit: '', confidence })

  add('material.class', 'Material class', evaluation.material.materialClass.value, evaluation.material.materialClass.confidence)
  add('material.phase', 'Phase', evaluation.material.phase.value, evaluation.material.phase.confidence)
  add('electronic.conductivity', 'Conductivity', evaluation.electronic.conductivity.value, evaluation.electronic.conductivity.confidence)
  add('electronic.magnetism', 'Magnetism', evaluation.electronic.magnetism.value, evaluation.electronic.magnetism.confidence)
  add('reactivity.redox', 'Redox character', evaluation.reactivity.redox.value, evaluation.reactivity.redox.confidence)
  add('reactivity.acidBase', 'Acid/base character', evaluation.reactivity.acidBase.value, evaluation.reactivity.acidBase.confidence)
  add('reality.verdict', 'Reality verdict', evaluation.reality.verdict.value, evaluation.reality.verdict.confidence)
  return entries
}

function metricDeltas(before: EngineEvaluation, after: EngineEvaluation): MetricDelta[] {
  const deltas: MetricDelta[] = []
  const compare = (beforeMap: Map<string, ValueEntry>, afterMap: Map<string, ValueEntry>) => {
    for (const [path, beforeEntry] of beforeMap) {
      const afterEntry = afterMap.get(path)
      if (!afterEntry) continue
      if (beforeEntry.value === afterEntry.value) continue
      deltas.push({
        path,
        label: beforeEntry.label,
        before: beforeEntry.value,
        after: afterEntry.value,
        delta:
          typeof beforeEntry.value === 'number' && typeof afterEntry.value === 'number'
            ? Number((afterEntry.value - beforeEntry.value).toFixed(4))
            : null,
        unit: beforeEntry.unit || afterEntry.unit,
        confidence: worstConfidence(beforeEntry.confidence, afterEntry.confidence),
      })
    }
  }
  compare(collectMetrics(before), collectMetrics(after))
  compare(collectCategoricals(before), collectCategoricals(after))
  return deltas.sort((a, b) => a.path.localeCompare(b.path))
}

function bondDeltas(before: EngineEvaluation, after: EngineEvaluation): BondDelta[] {
  const key = (pair: [string, string]) => [...pair].sort().join('-')
  const beforeBonds = new Map(
    before.bonding.bonds.map((bond) => [key(bond.pair), bond.bondOrder.value]),
  )
  const afterBonds = new Map(
    after.bonding.bonds.map((bond) => [key(bond.pair), bond.bondOrder.value]),
  )
  const deltas: BondDelta[] = []

  for (const [pair, order] of beforeBonds) {
    if (!afterBonds.has(pair)) {
      deltas.push({ pair: pair.split('-') as [string, string], change: 'removed', beforeOrder: order, afterOrder: null })
    } else if (afterBonds.get(pair) !== order) {
      deltas.push({ pair: pair.split('-') as [string, string], change: 'order-changed', beforeOrder: order, afterOrder: afterBonds.get(pair) ?? null })
    }
  }
  for (const [pair, order] of afterBonds) {
    if (!beforeBonds.has(pair)) {
      deltas.push({ pair: pair.split('-') as [string, string], change: 'added', beforeOrder: null, afterOrder: order })
    }
  }
  return deltas.sort((a, b) => a.pair.join('-').localeCompare(b.pair.join('-')))
}

function oxidationDeltas(before: EngineEvaluation, after: EngineEvaluation): OxidationDelta[] {
  const states = (evaluation: EngineEvaluation) =>
    new Map(evaluation.oxidation.assignments.map((assignment) => [assignment.symbol, assignment.state]))
  const beforeStates = states(before)
  const afterStates = states(after)
  const symbols = new Set([...beforeStates.keys(), ...afterStates.keys()])
  const deltas: OxidationDelta[] = []
  for (const symbol of [...symbols].sort()) {
    const a = beforeStates.get(symbol) ?? null
    const b = afterStates.get(symbol) ?? null
    if (a !== b) deltas.push({ symbol, before: a, after: b })
  }
  return deltas
}

function warningDeltas(before: EngineEvaluation, after: EngineEvaluation): WarningDelta[] {
  const key = (warning: EngineWarning) => `${warning.code}|${warning.title}`
  const beforeSet = new Map(before.warnings.map((warning) => [key(warning), warning]))
  const afterSet = new Map(after.warnings.map((warning) => [key(warning), warning]))
  const deltas: WarningDelta[] = []

  for (const [id, warning] of beforeSet) {
    if (!afterSet.has(id)) {
      deltas.push({ code: warning.code, change: 'removed', title: warning.title, severity: warning.severity, atoms: warning.atoms ?? [] })
    }
  }
  for (const [id, warning] of afterSet) {
    if (!beforeSet.has(id)) {
      deltas.push({ code: warning.code, change: 'added', title: warning.title, severity: warning.severity, atoms: warning.atoms ?? [] })
    }
  }
  return deltas.sort(
    (a, b) => a.code.localeCompare(b.code) || a.title.localeCompare(b.title),
  )
}

export function diffEvaluations(
  before: EngineEvaluation,
  after: EngineEvaluation,
): EvaluationDiff {
  const metrics = metricDeltas(before, after)
  const bonds = bondDeltas(before, after)
  const oxidation = oxidationDeltas(before, after)
  const warnings = warningDeltas(before, after)

  const summary: string[] = []
  for (const delta of oxidation) {
    summary.push(`${delta.symbol} oxidation state ${delta.before ?? 'none'} → ${delta.after ?? 'none'}`)
  }
  for (const delta of bonds) {
    summary.push(
      `${delta.pair.join('-')} bond ${delta.change}${delta.change === 'order-changed' ? ` (${delta.beforeOrder} → ${delta.afterOrder})` : ''}`,
    )
  }
  for (const delta of metrics.filter((metric) => metric.delta !== null)) {
    summary.push(
      `${delta.label} ${delta.before} → ${delta.after}${delta.unit ? ` ${delta.unit}` : ''} (Δ ${delta.delta! > 0 ? '+' : ''}${delta.delta})`,
    )
  }
  for (const delta of warnings) {
    summary.push(`${delta.change} warning: ${delta.title}`)
  }

  return {
    empty: metrics.length === 0 && bonds.length === 0 && oxidation.length === 0 && warnings.length === 0,
    metrics,
    bonds,
    oxidation,
    warnings,
    summary,
  }
}
