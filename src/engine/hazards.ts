/**
 * Safety and hazard flags (EF-23).
 *
 * Flags surface risk information without blocking exploration:
 *
 * - Per-element hazards come straight from the dataset (`element.hazards`)
 *   and keep their documented severity mapping.
 * - Compound-level risks come from the reactivity hints (incompatible pairs),
 *   the phase (asphyxiant gases) and unstable redox mixtures.
 *
 * Every report carries the same disclaimer, and nothing here is presented as
 * a safety assessment. The report is plain JSON, so it travels with the run.
 */

import type { Element, Hazard } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { MaterialResult } from './material'
import { normalizeMix, type ElementMix } from './mix'
import type { ReactivityResult } from './reactivity'
import type {
  HazardFlag,
  HazardReport,
  HazardSeverity,
} from './types'

export const HAZARD_DISCLAIMER =
  'Hazard flags are informational only and are not safety advice. ' +
  'Consult a qualified professional and the substance safety data sheet (SDS) ' +
  'before handling, storing or disposing of any material.'

/** Documented severity for each dataset hazard marker. */
export const DATASET_HAZARD_SEVERITY: Record<Hazard, HazardSeverity> = {
  toxic: 'danger',
  flammable: 'caution',
  explosive: 'extreme',
  radioactive: 'extreme',
  corrosive: 'danger',
  oxidizer: 'caution',
  environmental: 'info',
  asphyxiant: 'caution',
}

const SEVERITY_RANK: Record<HazardSeverity, number> = {
  info: 0,
  caution: 1,
  danger: 2,
  extreme: 3,
}

/** Map a warning severity onto a hazard severity. */
function fromWarningSeverity(severity: 'info' | 'caution' | 'exotic'): HazardSeverity {
  return severity === 'exotic' ? 'extreme' : severity
}

function labelFor(kind: string): string {
  return kind
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export interface HazardInput {
  mix: ElementMix
  material: MaterialResult
  reactivity: ReactivityResult
}

export function collectHazards({ mix, material, reactivity }: HazardInput): HazardReport {
  const flags: HazardFlag[] = []
  const entries: { symbol: string; count: number; element: Element }[] = []
  for (const entry of normalizeMix(mix).entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (element) entries.push({ symbol: entry.symbol, count: entry.count, element })
  }

  // 1. Dataset hazard markers, grouped by kind so each appears once.
  const dataset = new Map<Hazard, { sources: string[]; confidence: HazardFlag['confidence'] }>()
  for (const { symbol, element } of entries) {
    const provenance = element.provenance['hazards']
    for (const hazard of element.hazards) {
      const current = dataset.get(hazard) ?? {
        sources: [],
        confidence: provenance?.confidence ?? 'derived',
      }
      current.sources.push(symbol)
      dataset.set(hazard, current)
    }
  }
  for (const [hazard, { sources, confidence }] of dataset) {
    flags.push({
      id: `dataset-${hazard}`,
      kind: hazard,
      label: labelFor(hazard),
      severity: DATASET_HAZARD_SEVERITY[hazard],
      sources: sources.map((symbol) => `${symbol}.hazards`),
      confidence,
      message: `${sources.join(', ')} carry the "${hazard}" hazard in the element dataset.`,
    })
  }

  // 2. Compound-level risks from the reactivity hints.
  for (const hint of reactivity.incompatibilities) {
    flags.push({
      id: `incompatibility-${hint.id}`,
      kind: 'incompatible',
      label: `Incompatible with ${hint.trigger}`,
      severity: fromWarningSeverity(hint.severity),
      sources: [hint.source],
      confidence: hint.confidence,
      message: hint.message,
    })
  }

  // 3. Phase-based risks.
  const phase = material.phase.value
  if (phase === 'gas') {
    const onlyNoble = entries.length > 0 && entries.every(({ element }) => element.category === 'noble-gas')
    const onlyNitrogen = entries.length === 1 && entries[0].symbol === 'N'
    if (onlyNoble || onlyNitrogen) {
      flags.push({
        id: 'asphyxiation-gas',
        kind: 'asphyxiation',
        label: 'Simple asphyxiant',
        severity: 'caution',
        sources: entries.map(({ symbol }) => symbol),
        confidence: 'derived',
        message: 'A colourless gas that can displace oxygen in an enclosed space.',
      })
    }
  }

  // 4. Redox mixtures that are likely to react on their own.
  if (reactivity.redox.value === 'redox-active') {
    flags.push({
      id: 'unstable-redox-mixture',
      kind: 'unstable-mixture',
      label: 'Redox-active mixture',
      severity: 'caution',
      sources: [reactivity.redox.source],
      confidence: reactivity.redox.confidence,
      message: 'The mix contains both an oxidizer and a reducer, so it may react without external energy.',
    })
  }

  flags.sort(
    (a, b) =>
      SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
      a.kind.localeCompare(b.kind) ||
      a.id.localeCompare(b.id),
  )

  const overallSeverity = flags.reduce<HazardSeverity>(
    (worst, flag) => (SEVERITY_RANK[flag.severity] > SEVERITY_RANK[worst] ? flag.severity : worst),
    'info',
  )

  return { flags, overallSeverity, disclaimer: HAZARD_DISCLAIMER }
}
