/**
 * Reactivity, acidity / basicity, catalysis and corrosion (EF-22).
 *
 * Composition-level heuristics, each attached to the rule that produced it:
 *
 * - Reactivity rises with alkali / alkaline-earth metals, halogens and strong
 *   oxidizer-reducer pairs. Alkali metal + water is pinned near the top.
 * - Acid/base character combines the EF-20 material scores with direct rules
 *   (hydroxides are basic, oxoacids and nonmetal oxides acidic, Al/Zn oxides
 *   amphoteric, water amphoteric).
 * - Redox character comes from oxidizer (F, O, Cl, high electronegativity) and
 *   reducer (electropositive metals, hydride H) scores.
 * - Catalytic potential favours transition metals and their oxides; corrosion
 *   resistance falls for alkali metals and strong oxidizers.
 *
 * Every hint carries a source rule and a confidence - nothing is asserted
 * without provenance.
 */

import type { Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { BondResult } from './bonding'
import type { MaterialResult } from './material'
import { categorical, metric } from './metric'
import { normalizeMix, type ElementMix } from './mix'
import type { OxidationResult } from './oxidation'
import type {
  AcidBaseCharacter,
  CategoricalMetric,
  EngineWarning,
  IncompatibilityHint,
  Metric,
  ReactivityProperties,
  RedoxCharacter,
} from './types'

export interface ReactivityInput {
  mix: ElementMix
  oxidation: OxidationResult
  bonding: BondResult
  material: MaterialResult
}

export interface ReactivityResult extends ReactivityProperties {
  warnings: EngineWarning[]
}

interface Fact {
  symbol: string
  count: number
  element: Element
}

/** Oxides of these metals are amphoteric in water. */
const AMPHOTERIC_OXIDE_METALS = new Set(['Al', 'Zn', 'Be', 'Ga', 'In', 'Sn', 'Pb', 'Cr'])

/** Metals that stay shiny in air. */
const NOBLE_METALS = new Set(['Au', 'Pt', 'Ag', 'Pd'])

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function gather(entries: Fact[]): {
  has: (symbol: string) => boolean
  symbols: Set<string>
  elements: Element[]
  maxEn: number
  minEn: number
  anyMetal: boolean
} {
  const symbols = new Set(entries.map((entry) => entry.symbol))
  const elements = entries.map((entry) => entry.element)
  const enValues = elements
    .map((element) => element.electronegativityPauling)
    .filter((value): value is number => value !== null)
  return {
    has: (symbol) => symbols.has(symbol),
    symbols,
    elements,
    maxEn: enValues.length > 0 ? Math.max(...enValues) : 0,
    minEn: enValues.length > 0 ? Math.min(...enValues) : 0,
    anyMetal: elements.some((element) =>
      [
        'alkali-metal',
        'alkaline-earth-metal',
        'transition-metal',
        'post-transition-metal',
        'lanthanide',
        'actinide',
      ].includes(element.category),
    ),
  }
}

function estimateAcidBase(
  facts: ReturnType<typeof gather>,
  material: MaterialResult,
): CategoricalMetric<AcidBaseCharacter> {
  const { has, elements } = facts
  const nobleOnly =
    elements.length > 0 && elements.every((element) => element.category === 'noble-gas')
  if (nobleOnly) {
    return categorical('neutral', 'derived', 'noble-gas-inert', 'closed shells do not donate or accept protons')
  }

  if (has('H') && has('O') && facts.symbols.size === 2) {
    return categorical('amphoteric', 'derived', 'water-amphoteric', 'water both donates and accepts a proton')
  }

  let acid = material.scores.acid ?? 0
  let base = material.scores.base ?? 0

  if (has('O') && elements.some((element) => AMPHOTERIC_OXIDE_METALS.has(element.symbol))) {
    acid = Math.max(acid, 0.5)
    base = Math.max(base, 0.5)
  }
  if (has('O') && !facts.anyMetal) {
    acid = Math.max(acid, 0.4)
  }
  if (has('H') && facts.anyMetal && has('O')) {
    base = Math.max(base, 0.5)
  }

  if (acid >= 0.35 && base >= 0.35) {
    return categorical('amphoteric', 'speculative', 'both-acid-and-base-rules', 'the material can act as an acid and as a base')
  }
  if (acid >= 0.35 && acid >= base) {
    return categorical('acidic', 'speculative', 'acid-rules', 'acidic rules outscored basic ones')
  }
  if (base >= 0.35 && base > acid) {
    return categorical('basic', 'speculative', 'base-rules', 'basic rules outscored acidic ones')
  }
  if (material.materialClass.value === 'unknown') {
    return categorical('unknown', 'unknown', 'no-acid-base-rule', 'the material class is unknown')
  }
  return categorical('neutral', 'speculative', 'no-acid-base-rule', 'no acidic or basic rule fired')
}

function estimateRedox(
  facts: ReturnType<typeof gather>,
  material: MaterialResult,
  hydrogenState: number,
): CategoricalMetric<RedoxCharacter> {
  const { has, elements } = facts
  const nobleOnly =
    elements.length > 0 && elements.every((element) => element.category === 'noble-gas')
  if (nobleOnly) {
    return categorical('inert', 'derived', 'noble-gas-inert', 'closed shells neither oxidise nor reduce')
  }

  const alkali = elements.some((element) => element.category === 'alkali-metal')
  const alkaline = elements.some((element) => element.category === 'alkaline-earth-metal')

  const oxidizer =
    (has('F') ? 0.9 : 0) +
    (has('O') ? 0.55 : 0) +
    (has('Cl') ? 0.4 : 0) +
    (facts.maxEn >= 3 ? 0.2 : facts.maxEn >= 2.5 ? 0.1 : 0)
  const reducer =
    (alkali ? 0.9 : 0) +
    (alkaline ? 0.7 : 0) +
    (has('H') ? 0.25 + (hydrogenState < 0 ? 0.3 : 0) : 0) +
    (facts.minEn > 0 && facts.minEn < 1.6 ? 0.3 : 0)

  const stableSalt =
    material.materialClass.value === 'salt' &&
    !elements.some((element) => element.category === 'transition-metal')

  if (stableSalt && oxidizer < 0.7) {
    return categorical('inert', 'speculative', 'stable-ionic-solid', 'a stable ionic solid is not strongly redox active')
  }
  if (oxidizer >= 0.5 && reducer >= 0.5) {
    return categorical('redox-active', 'speculative', 'oxidizer-and-reducer', 'the mix contains both an oxidizer and a reducer')
  }
  if (oxidizer >= reducer && oxidizer >= 0.2) {
    return categorical(
      oxidizer >= 0.75 ? 'strong-oxidizer' : 'oxidizer',
      'speculative',
      'oxidizer-score',
      `oxidizer score ${oxidizer.toFixed(2)} from electronegative elements`,
    )
  }
  if (reducer > oxidizer && reducer >= 0.2) {
    return categorical(
      reducer >= 0.75 ? 'strong-reducer' : 'reducer',
      'speculative',
      'reducer-score',
      `reducer score ${reducer.toFixed(2)} from electropositive elements`,
    )
  }
  return categorical('unknown', 'unknown', 'no-redox-rule', 'no oxidizer or reducer rule fired')
}

function estimateReactivityIndex(
  facts: ReturnType<typeof gather>,
  redox: CategoricalMetric<RedoxCharacter>,
  bonding: BondResult,
): Metric {
  const { has, elements } = facts
  const nobleOnly =
    elements.length > 0 && elements.every((element) => element.category === 'noble-gas')

  if (nobleOnly) {
    return metric(0.05, '', 'derived', 'noble gases are inert', 'only excited or forced compounds react')
  }

  const alkali = elements.some((element) => element.category === 'alkali-metal')
  const alkaline = elements.some((element) => element.category === 'alkaline-earth-metal')
  const halogen = elements.some((element) => element.category === 'halogen')

  let index = 0.3
  if (alkali) index += 0.3
  if (alkaline) index += 0.2
  if (halogen) index += 0.2
  if (has('F')) index += 0.15
  if (has('O')) index += 0.1
  if (has('H')) index += 0.05
  if (redox.value === 'redox-active') index += 0.2
  if (bonding.bonds.some((bond) => (bond.bondOrder.value ?? 1) < 0)) index += 0.2

  if (alkali && has('O') && has('H')) {
    index = Math.max(index, 0.95)
  }
  return metric(Number(clamp01(index).toFixed(2)), '', 'speculative', 'weighted element reactivity heuristic')
}

function estimateCatalyticPotential(facts: ReturnType<typeof gather>): Metric {
  const { has, elements } = facts
  const nobleOnly =
    elements.length > 0 && elements.every((element) => element.category === 'noble-gas')
  if (nobleOnly) {
    return metric(0.05, '', 'speculative', 'noble gases do not catalyse at ordinary conditions')
  }

  const transition = elements.some((element) => element.category === 'transition-metal')
  const lanthanide = elements.some((element) => element.category === 'lanthanide')
  let potential = 0.1
  if (transition) potential += 0.4
  if (lanthanide) potential += 0.3
  if (transition && has('O')) potential += 0.1
  if (has('Ni') || has('Pt') || has('Pd')) potential += 0.15
  return metric(Number(clamp01(potential).toFixed(2)), '', 'speculative', 'transition-metal and oxide surface heuristic')
}

function estimateCorrosionResistance(facts: ReturnType<typeof gather>): Metric {
  const { has, elements } = facts
  const nobleOnly =
    elements.length > 0 && elements.every((element) => element.category === 'noble-gas')
  if (nobleOnly) {
    return metric(1, '', 'derived', 'noble gases do not corrode')
  }

  const alkali = elements.some((element) => element.category === 'alkali-metal')
  const alkaline = elements.some((element) => element.category === 'alkaline-earth-metal')
  const nobleMetal = elements.some((element) => NOBLE_METALS.has(element.symbol))
  const transition = elements.some((element) => element.category === 'transition-metal')

  let resistance = 0.5
  if (nobleMetal) resistance += 0.4
  else if (transition) resistance += 0.1
  if (alkaline) resistance -= 0.2
  if (alkali) resistance -= 0.4
  if (has('F')) resistance -= 0.3
  if (has('O') && has('H')) resistance -= 0.1
  return metric(
    Number(clamp01(resistance).toFixed(2)),
    '',
    'speculative',
    'electropositivity and oxidizer heuristic',
  )
}

function findIncompatibilities(facts: ReturnType<typeof gather>): IncompatibilityHint[] {
  const { has, elements } = facts
  const hints: IncompatibilityHint[] = []
  const push = (
    id: string,
    trigger: string,
    severity: IncompatibilityHint['severity'],
    message: string,
    source: string,
    confidence: IncompatibilityHint['confidence'],
  ) => hints.push({ id, trigger, severity, message, source, confidence })

  const alkali = elements.some((element) => element.category === 'alkali-metal')
  const halogen = elements.some((element) => element.category === 'halogen')

  if (alkali && has('O') && has('H')) {
    push(
      'alkali-water',
      'water',
      'exotic',
      'An alkali metal with water (or hydroxide) reacts violently and releases hydrogen.',
      'alkali-metal-water',
      'derived',
    )
  }
  if (alkali && halogen) {
    push(
      'alkali-halogen',
      'halogen',
      'caution',
      'An alkali metal and a halogen react exothermically to form a salt.',
      'alkali-metal-halogen',
      'derived',
    )
  }
  if (alkali && !has('O')) {
    push(
      'alkali-air',
      'air / moisture',
      'caution',
      'Alkali metals tarnish in air and react with moisture.',
      'alkali-metal-air',
      'derived',
    )
  }
  if (has('H') && has('O') && (has('F') || has('Cl'))) {
    push(
      'oxidizer-fuel',
      'heat / ignition',
      'caution',
      'An oxidizer next to hydrogen (or organics) can ignite.',
      'oxidizer-hydrogen',
      'speculative',
    )
  }
  return hints
}

export function analyzeReactivity({
  mix,
  oxidation,
  bonding,
  material,
}: ReactivityInput): ReactivityResult {
  const entries: Fact[] = []
  for (const entry of normalizeMix(mix).entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (element) entries.push({ symbol: entry.symbol, count: entry.count, element })
  }
  const facts = gather(entries)
  const hydrogenState = oxidation.assignments.find((assignment) => assignment.symbol === 'H')?.state ?? 0

  const redox = estimateRedox(facts, material, hydrogenState)
  const acidBase = estimateAcidBase(facts, material)
  const warnings: EngineWarning[] = []

  const noble = facts.elements.filter((element) => element.category === 'noble-gas')
  if (noble.length > 0 && facts.elements.length > noble.length) {
    warnings.push({
      code: 'noble-gas-reactivity',
      severity: 'info',
      title: `Noble gas in a reactive mix (${noble.map((element) => element.symbol).join(', ')})`,
      message: 'Noble gases usually stay inert; only a few compounds (e.g. XeF4) exist.',
      why: 'The mix pairs a closed-shell noble gas with other elements.',
      changes: [],
    })
  }

  return {
    reactivityIndex: estimateReactivityIndex(facts, redox, bonding),
    redox,
    acidBase,
    catalyticPotential: estimateCatalyticPotential(facts),
    corrosionResistance: estimateCorrosionResistance(facts),
    incompatibilities: findIncompatibilities(facts),
    warnings,
  }
}
