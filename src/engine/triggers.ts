/**
 * Reaction circumstance triggers (EF-65).
 *
 * Lists the conditions under which a combination reacts - water, moisture,
 * air, acid, base, heat, light, pressure, catalyst, inert atmosphere, electric
 * current - each with:
 *
 * - severity (info / caution / danger / extreme),
 * - kinetics (spontaneous or needs activation),
 * - the rule that produced it and a plain-language explanation,
 * - a flammable / explosive range hint where one is meaningful.
 *
 * One trigger per kind is kept (the most severe). Noble gases produce no
 * trigger at all. Everything is informational - never instructions - and the
 * report always carries the hazard disclaimer.
 */

import type { Confidence, Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import { HAZARD_DISCLAIMER } from './hazards'
import type { MaterialResult } from './material'
import { normalizeMix, type ElementMix } from './mix'
import type { ReactivityResult } from './reactivity'
import type {
  EngineWarning,
  HazardReport,
  HazardSeverity,
  Kinetics,
  TriggerHint,
  TriggerKind,
} from './types'
import { TRIGGER_KINDS } from './types'

export interface TriggerInput {
  mix: ElementMix
  reactivity: ReactivityResult
  hazards: HazardReport
  material: MaterialResult
}

export interface TriggerResult {
  triggers: TriggerHint[]
  inert: boolean
  disclaimer: string
  warnings: EngineWarning[]
}

const SEVERITY_RANK: Record<HazardSeverity, number> = {
  info: 0,
  caution: 1,
  danger: 2,
  extreme: 3,
}

interface Fact {
  symbol: string
  count: number
  element: Element
}

export function findTriggers({
  mix,
  reactivity,
  hazards,
  material,
}: TriggerInput): TriggerResult {
  const entries: Fact[] = []
  for (const entry of normalizeMix(mix).entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (element) entries.push({ symbol: entry.symbol, count: entry.count, element })
  }

  const symbols = new Set(entries.map((entry) => entry.symbol))
  const elements = entries.map((entry) => entry.element)
  const has = (symbol: string) => symbols.has(symbol)
  const anyCategory = (category: Element['category']) =>
    elements.some((element) => element.category === category)

  const nobleOnly = elements.length > 0 && elements.every((e) => e.category === 'noble-gas')
  const alkali = anyCategory('alkali-metal')
  const alkaline = anyCategory('alkaline-earth-metal')
  const halogen = anyCategory('halogen')
  const transition = anyCategory('transition-metal')
  const hasH = has('H')
  const hasO = has('O')
  const hasC = has('C')
  const anyMetal = entries.some(({ element }) =>
    [
      'alkali-metal',
      'alkaline-earth-metal',
      'transition-metal',
      'post-transition-metal',
      'lanthanide',
      'actinide',
    ].includes(element.category),
  )
  const acidBase = reactivity.acidBase.value
  const hazardKinds = new Set(hazards.flags.map((flag) => flag.kind))

  const candidates: TriggerHint[] = []
  const add = (
    kind: TriggerKind,
    severity: HazardSeverity,
    kinetics: Kinetics,
    source: string,
    explanation: string,
    confidence: Confidence = 'speculative',
    range?: string,
  ) => {
    candidates.push({
      id: `${kind}-${source}`,
      kind,
      severity,
      kinetics,
      confidence,
      source,
      explanation,
      ...(range ? { range } : {}),
    })
  }

  if (nobleOnly) {
    return {
      triggers: [],
      inert: true,
      disclaimer: HAZARD_DISCLAIMER,
      warnings: [],
    }
  }

  // Water and moisture.
  if (alkali && hasH && hasO) {
    add(
      'water',
      'extreme',
      'spontaneous',
      'alkali-metal-water',
      'An alkali metal reacts violently with water, releasing hydrogen and heat.',
      'derived',
    )
  } else if (alkali) {
    add(
      'water',
      'danger',
      'spontaneous',
      'alkali-metal-moisture',
      'Alkali metals react with moisture in the air.',
      'derived',
    )
  }
  if (alkaline && hasH && hasO) {
    add(
      'water',
      'danger',
      'spontaneous',
      'alkaline-earth-water',
      'Alkaline-earth metals react with water; vigour increases down the group.',
      'speculative',
    )
  }
  if (hasH && anyMetal && acidBase === 'basic') {
    add(
      'water',
      'danger',
      'spontaneous',
      'metal-hydride-water',
      'Metal hydrides hydrolyse in water, releasing hydrogen.',
      'speculative',
    )
  }
  if (material.materialClass.value === 'salt' || material.materialClass.value === 'base') {
    add(
      'moisture',
      'info',
      'spontaneous',
      'hygroscopic-solid',
      'Many salts and bases absorb moisture from the air; store dry.',
      'speculative',
    )
  }

  // Air.
  if (alkali) {
    add(
      'air',
      'danger',
      'spontaneous',
      'alkali-metal-air',
      'Alkali metals tarnish instantly and can ignite in air.',
      'derived',
    )
  } else if (alkaline || (hasH && hasO)) {
    add(
      'air',
      'caution',
      'needs-activation',
      'oxidizable-mix',
      'Finely divided metals and hydrogen-rich mixes can oxidise in air.',
      'speculative',
    )
  }

  // Acid and base.
  if (anyMetal && (halogen || (!hasO && hasH))) {
    add(
      'acid',
      'caution',
      'spontaneous',
      'metal-acid',
      'Metals react with acids to release hydrogen.',
      'speculative',
    )
  }
  if (acidBase === 'basic') {
    add('acid', 'info', 'spontaneous', 'acid-base-neutralisation', 'A basic material is neutralised by acid.', 'derived')
  }
  if (acidBase === 'acidic') {
    add('base', 'info', 'spontaneous', 'acid-base-neutralisation', 'An acidic material is neutralised by base.', 'derived')
  }

  // Heat, with flammable / explosive range hints.
  if (reactivity.redox.value === 'redox-active') {
    add(
      'heat',
      hazardKinds.has('explosive') ? 'extreme' : 'caution',
      'needs-activation',
      'exothermic-redox',
      'A redox-active mix can release heat once initiated.',
      'speculative',
      hazardKinds.has('explosive') ? 'explosive mixture - see SDS' : undefined,
    )
  }
  if (hasH && hasO && !hasC) {
    add(
      'heat',
      'danger',
      'needs-activation',
      'hydrogen-oxygen',
      'Hydrogen / oxygen mixtures ignite easily.',
      'interpolated',
      'H2 in air: 4-75 vol%',
    )
  } else if (hasC && hasH && hasO) {
    add(
      'heat',
      'caution',
      'needs-activation',
      'organic-combustion',
      'Organic vapours burn in air.',
      'speculative',
      'hydrocarbon vapours: narrow range - check the SDS',
    )
  }
  if (hazardKinds.has('flammable') && hasH) {
    add('heat', 'danger', 'needs-activation', 'flammable-hazard', 'The input is flagged flammable.', 'derived')
  }

  // Light.
  if (halogen && (hasH || hasC)) {
    add(
      'light',
      'caution',
      'needs-activation',
      'photochemical-halogen',
      'Halogen / hydrocarbon mixtures can react photochemically.',
      'speculative',
    )
  }
  if (has('Ag') && halogen) {
    add(
      'light',
      'info',
      'needs-activation',
      'photosensitive-silver-halide',
      'Silver halides darken in light.',
      'derived',
    )
  }

  // Pressure.
  if (material.phase.value === 'gas' && entries.length > 1) {
    add('pressure', 'info', 'spontaneous', 'gas-phase-pressure', 'Gas-phase mixtures are pressure-sensitive.', 'derived')
  }
  if (entries.length > 1 && elements.some((element) => element.category === 'noble-gas')) {
    add(
      'pressure',
      'info',
      'needs-activation',
      'noble-gas-pressure',
      'Noble-gas compounds need high pressure and a strong oxidizer.',
      'speculative',
    )
  }

  // Catalyst.
  if (transition) {
    add('catalyst', 'info', 'spontaneous', 'transition-metal-catalyst', 'A transition metal can catalyse the reaction.', 'derived')
  }

  // Inert atmosphere, only when handling really needs it.
  if (
    reactivity.incompatibilities.some(
      (hint) => hint.trigger.includes('air') || hint.trigger === 'water',
    )
  ) {
    add(
      'inert-atmosphere',
      'caution',
      'spontaneous',
      'required-inert-atmosphere',
      'Handle under an inert, dry atmosphere.',
      'derived',
    )
  }

  // Electric current.
  if (hasH && hasO) {
    add(
      'electric-current',
      'caution',
      'needs-activation',
      'electrolysis-water',
      'Water can be electrolysed; the resulting hydrogen / oxygen mixture is flammable.',
      'speculative',
    )
  } else if (material.materialClass.value === 'salt') {
    add(
      'electric-current',
      'info',
      'needs-activation',
      'electrolysis-salt',
      'Molten or dissolved salts conduct and can be electrolysed.',
      'speculative',
    )
  }

  // One trigger per kind: keep the most severe.
  const byKind = new Map<TriggerKind, TriggerHint>()
  for (const candidate of candidates) {
    const existing = byKind.get(candidate.kind)
    if (!existing || SEVERITY_RANK[candidate.severity] > SEVERITY_RANK[existing.severity]) {
      byKind.set(candidate.kind, candidate)
    }
  }
  const triggers = [...byKind.values()].sort(
    (a, b) =>
      SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
      TRIGGER_KINDS.indexOf(a.kind) - TRIGGER_KINDS.indexOf(b.kind),
  )

  return {
    triggers,
    inert: triggers.length === 0,
    disclaimer: HAZARD_DISCLAIMER,
    warnings: [],
  }
}
