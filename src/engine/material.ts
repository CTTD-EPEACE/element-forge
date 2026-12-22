/**
 * Material classification (EF-20).
 *
 * Answers "what kind of material is this?" from composition alone, with a
 * scored rule set instead of a single hard-coded branch:
 *
 * - Every rule argues for one class with a 0..1 weight. Weights for the same
 *   class combine as 1 - Π(1 - w), so independent hints reinforce each other
 *   without ever exceeding 1.
 * - The best-scoring class wins; ties break in MATERIAL_CLASSES order so the
 *   result is deterministic.
 * - If nothing scores above UNKNOWN_THRESHOLD the class is `unknown` and the
 *   best-scoring class is reported as the nearest analog.
 *
 * Phase, density and hardness are separate estimates derived from the class,
 * the element dataset and the requested conditions. Everything is heuristic:
 * outputs are labelled with their confidence and source, never presented as
 * measured fact.
 */

import type { Element, ElementCategory } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { BondResult } from './bonding'
import { categorical, metric, unknownMetric } from './metric'
import { normalizeMix, type ElementMix } from './mix'
import type { OxidationResult } from './oxidation'
import type {
  CategoricalMetric,
  ClassificationRule,
  EngineWarning,
  MaterialClass,
  MaterialClassification,
  MaterialPhase,
  Metric,
} from './types'
import { MATERIAL_CLASSES } from './types'

export const DEFAULT_TEMPERATURE_K = 298.15
export const DEFAULT_PRESSURE_KPA = 101.325

/** Above this temperature matter is treated as a (cool) plasma. */
export const PLASMA_THRESHOLD_K = 10_000

/** Best class must beat this score to leave the unknown bucket. */
export const UNKNOWN_THRESHOLD = 0.35

const AVOGADRO = 6.02214076e23
const GAS_CONSTANT_L_KPA = 8.314462618

export interface MaterialConditions {
  temperatureK?: number
  pressureKPa?: number
}

export interface MaterialInput {
  mix: ElementMix
  oxidation: OxidationResult
  bonding: BondResult
  conditions?: MaterialConditions
}

export interface MaterialResult extends MaterialClassification {
  warnings: EngineWarning[]
}

interface Fact {
  symbol: string
  count: number
  element: Element
}

interface Facts {
  entries: Fact[]
  atomCount: number
  distinct: number
  symbols: Set<string>
  allMetal: boolean
  anyMetal: boolean
  anyMetalloid: boolean
  nobleAtoms: number
  metalAtoms: number
  nonmetalAtoms: number
  enSpread: number
  maxIonicCharacter: number
  has: (symbol: string) => boolean
}

const METAL_CATEGORIES = new Set<ElementCategory>([
  'alkali-metal',
  'alkaline-earth-metal',
  'transition-metal',
  'post-transition-metal',
  'lanthanide',
  'actinide',
])

function isMetal(element: Element): boolean {
  return METAL_CATEGORIES.has(element.category)
}

function gatherFacts(entries: Fact[], bonding: BondResult): Facts {
  const symbols = new Set(entries.map((entry) => entry.symbol))
  const enValues: number[] = []
  let atomCount = 0
  let metalAtoms = 0
  let nonmetalAtoms = 0
  let nobleAtoms = 0
  let anyMetalloid = false

  for (const { count, element } of entries) {
    atomCount += count
    if (isMetal(element)) metalAtoms += count
    else nonmetalAtoms += count
    if (element.category === 'metalloid') anyMetalloid = true
    if (element.category === 'noble-gas') nobleAtoms += count
    if (element.electronegativityPauling !== null) enValues.push(element.electronegativityPauling)
  }

  const ionic = bonding.bonds
    .map((bond) => bond.ionicCharacter.value)
    .filter((value): value is number => value !== null)

  return {
    entries,
    atomCount,
    distinct: entries.length,
    symbols,
    allMetal: atomCount > 0 && metalAtoms === atomCount,
    anyMetal: metalAtoms > 0,
    anyMetalloid,
    nobleAtoms,
    metalAtoms,
    nonmetalAtoms,
    enSpread: enValues.length > 1 ? Math.max(...enValues) - Math.min(...enValues) : 0,
    maxIonicCharacter: ionic.length > 0 ? Math.max(...ionic) : 0,
    has: (symbol) => symbols.has(symbol),
  }
}

interface ScoreBoard {
  scores: Map<MaterialClass, number>
  rules: ClassificationRule[]
}

function addRule(
  board: ScoreBoard,
  materialClass: MaterialClass,
  weight: number,
  id: string,
  description: string,
): void {
  const clamped = Math.min(1, Math.max(0, weight))
  if (clamped === 0) return
  const current = board.scores.get(materialClass) ?? 0
  board.scores.set(materialClass, 1 - (1 - current) * (1 - clamped))
  board.rules.push({ id, description, materialClass, weight: clamped })
}

interface ClassOutcome {
  materialClass: CategoricalMetric<MaterialClass>
  rules: ClassificationRule[]
  scores: Partial<Record<MaterialClass, number>>
  nearestAnalog: MaterialClass | null
}

function classifyClass(facts: Facts, hydrogenState: number | null): ClassOutcome {
  const board: ScoreBoard = { scores: new Map(), rules: [] }
  const add = (
    materialClass: MaterialClass,
    weight: number,
    id: string,
    description: string,
  ) => addRule(board, materialClass, weight, id, description)

  if (facts.distinct === 1) {
    const element = facts.entries[0]?.element
    if (element) {
      if (element.category === 'noble-gas') {
        add('inert-gas', 1, 'noble-gas-element', `${element.symbol} is a noble gas`)
      } else if (element.category === 'metalloid') {
        add(
          'semiconductor',
          0.8,
          'metalloid-element',
          `${element.symbol} is a metalloid - the semiconductor band of the table`,
        )
      } else if (isMetal(element)) {
        add('metal', 1, 'metal-element', `${element.symbol} is a metal`)
      } else {
        add('insulator', 0.6, 'nonmetal-element', `${element.symbol} is a molecular nonmetal`)
      }
    }
  } else {
    // Noble gases: inert alone, mostly inert as a component.
    if (facts.nobleAtoms > 0) {
      if (facts.nobleAtoms === facts.atomCount) {
        add('inert-gas', 1, 'noble-gas-mixture', 'the mix contains only noble gases')
      } else {
        add('inert-gas', 0.3, 'noble-gas-component', 'a noble gas is present and stays inert')
      }
    }

    // Metal-only mixes.
    if (facts.allMetal) {
      add('alloy', 0.6, 'metal-mixture', 'every element in the mix is a metal')
      if (facts.enSpread >= 0.5) {
        add(
          'intermetallic',
          0.7,
          'electronegativity-contrast',
          `the metals differ in electronegativity by ${facts.enSpread.toFixed(2)}`,
        )
      } else {
        add('alloy', 0.3, 'similar-electronegativity', 'the metals have similar electronegativity')
      }
    }

    // Metalloids push towards semiconductor behaviour.
    if (facts.anyMetalloid) {
      add('semiconductor', 0.7, 'metalloid-component', 'a metalloid is present')
    }

    // Hydrogen-containing mixes: acids, bases, water or organic chains.
    if (facts.has('H')) {
      const hydride = hydrogenState !== null && hydrogenState < 0
      if (facts.anyMetal || hydride) {
        if (facts.has('O')) {
          add('base', 0.6, 'metal-hydroxide', 'metal + oxygen + hydrogen suggests a hydroxide')
        } else {
          add('base', 0.5, 'metal-hydride', 'metal + hydrogen suggests a hydride base')
        }
      } else {
        const water = facts.distinct === 2 && facts.has('O')
        const electronegativePartner = facts.entries.some(
          ({ symbol, element }) =>
            symbol !== 'H' &&
            (element.category === 'halogen' || ['O', 'S', 'Se', 'Te'].includes(symbol)),
        )
        if (electronegativePartner) {
          if (water) {
            add('insulator', 0.5, 'water-amphoteric', 'H + O is amphoteric water')
            add('acid', 0.2, 'water-proton-donor', 'water can donate a proton')
            add('base', 0.2, 'water-proton-acceptor', 'water can accept a proton')
          } else {
            add(
              'acid',
              0.7,
              'hydrogen-nonmetal-acid',
              'hydrogen + an electronegative nonmetal suggests a hydride acid',
            )
          }
        }
        if (facts.has('O') && ['C', 'N', 'S', 'P'].some((symbol) => facts.has(symbol))) {
          add('acid', 0.75, 'hydrogen-oxoacid', 'H + O + a nonmetal suggests an oxoacid')
        }
        if (facts.has('C')) {
          if (facts.has('O')) {
            add(
              'polymer',
              0.4,
              'carbon-hydrogen-oxygen-chain',
              'C + H + O is the backbone of organic polymers',
            )
            add('insulator', 0.3, 'organic-molecule', 'a covalent organic molecule')
          } else {
            add('insulator', 0.5, 'hydrocarbon-molecule', 'a covalent hydrocarbon molecule')
            add('polymer', 0.25, 'carbon-chain-precursor', 'carbon chains are polymer precursors')
          }
        }
      }
    }

    // Metal + nonmetal mixes.
    if (facts.anyMetal && !facts.allMetal) {
      const halogen = facts.entries.some(({ element }) => element.category === 'halogen')

      if (halogen) add('salt', 0.85, 'metal-halide', 'metal + halogen forms a halide salt')
      if (facts.has('O') && !facts.has('H')) {
        add('ceramic', 0.8, 'metal-oxide', 'metal + oxygen forms an oxide ceramic')
        if (
          facts.entries.some(
            ({ element }) =>
              element.category === 'alkali-metal' || element.category === 'alkaline-earth-metal',
          )
        ) {
          add('base', 0.35, 'basic-metal-oxide', 'an alkali / alkaline-earth oxide is basic')
        }
      }

      const networkPartner = ['N', 'C', 'S', 'P', 'B', 'Si'].some((symbol) => facts.has(symbol))
      if (!facts.has('O') && !halogen && networkPartner) {
        if (facts.anyMetalloid) {
          add('semiconductor', 0.8, 'metal-metalloid', 'metal + metalloid is a semiconductor pair')
        } else {
          add('ceramic', 0.65, 'metal-nonmetal-network', 'metal + nonmetal forms a network solid')
        }
      }

      if (facts.has('C') && !facts.has('O') && !facts.has('H')) {
        add('alloy', 0.7, 'metal-carbon-alloy', 'a metal-rich carbide behaves like an alloy')
      }

      if (!halogen && facts.maxIonicCharacter >= 70) {
        add(
          'salt',
          0.5,
          'high-ionic-character',
          `the bond is ${facts.maxIonicCharacter.toFixed(0)}% ionic`,
        )
      }
      if (halogen && facts.maxIonicCharacter >= 60) {
        add('salt', 0.2, 'polar-halide', 'the halide bond is strongly ionic')
      }
    }

    // Nonmetal-only mixes.
    if (!facts.anyMetal) {
      if (facts.has('O')) {
        if (facts.has('Si')) {
          add('ceramic', 0.85, 'silica-network', 'silica forms a covalent network - a ceramic')
          add('glass-former', 0.5, 'silica-glass', 'silica is also a classic glass former')
        }
        if (facts.has('B')) {
          add('glass-former', 0.85, 'borate-glass', 'boron oxide is a classic glass former')
          add('ceramic', 0.4, 'boron-oxide-network', 'boron oxide forms a network solid')
        }
        if (facts.has('P')) {
          add('glass-former', 0.7, 'phosphate-glass', 'phosphorus oxide is a glass former')
          add('acid', 0.5, 'phosphorus-oxide-acidic', 'phosphorus oxide is acidic')
        }
        if (facts.has('C') && !facts.has('H')) {
          add('acid', 0.6, 'carbon-oxide-acidic', 'carbon oxide is acidic')
        }
        if ((facts.has('S') || facts.has('N')) && !facts.has('H')) {
          add('acid', 0.6, 'nonmetal-oxide-acidic', 'a nonmetal oxide is acidic')
        }
      }
      if (
        facts.distinct > 1 &&
        !facts.has('H') &&
        facts.entries.some(({ element }) => element.category === 'halogen')
      ) {
        add('insulator', 0.5, 'halogen-molecule', 'a halogen-rich molecular compound')
      }
    }
  }

  const candidates = MATERIAL_CLASSES.filter((materialClass) => materialClass !== 'unknown')
  let best: { materialClass: MaterialClass; score: number } | null = null
  for (const materialClass of candidates) {
    const score = board.scores.get(materialClass) ?? 0
    if (score > (best?.score ?? 0)) best = { materialClass, score }
  }

  const scores = Object.fromEntries(
    [...board.scores.entries()].filter(([, score]) => score > 0),
  ) as Partial<Record<MaterialClass, number>>

  const rules = [...board.rules].sort(
    (a, b) =>
      b.weight - a.weight ||
      MATERIAL_CLASSES.indexOf(a.materialClass) - MATERIAL_CLASSES.indexOf(b.materialClass) ||
      a.id.localeCompare(b.id),
  )

  if (!best || best.score < UNKNOWN_THRESHOLD) {
    const nearestAnalog = best?.materialClass ?? null
    return {
      materialClass: categorical(
        'unknown',
        'unknown',
        'no classification rule scored above the threshold',
        nearestAnalog
          ? `nearest analog: ${nearestAnalog} (${best?.score.toFixed(2)})`
          : 'no rules fired',
      ),
      rules,
      scores,
      nearestAnalog,
    }
  }

  const winning = rules.filter((rule) => rule.materialClass === best.materialClass)
  const strongest = winning[0]
  const confidence = facts.distinct === 1 ? 'derived' : 'speculative'

  return {
    materialClass: categorical(
      best.materialClass,
      confidence,
      strongest?.id ?? 'rule',
      winning.map((rule) => rule.description).join('; '),
    ),
    rules,
    scores,
    nearestAnalog: null,
  }
}

/* -------------------------------------------------------------------------- */
/* Phase                                                                      */
/* -------------------------------------------------------------------------- */

const PHASE_BOUNDARIES: Record<
  Exclude<MaterialClass, 'unknown'>,
  { meltingK: number; boilingK: number }
> = {
  metal: { meltingK: 1500, boilingK: 2600 },
  alloy: { meltingK: 1500, boilingK: 2600 },
  intermetallic: { meltingK: 1400, boilingK: 2500 },
  salt: { meltingK: 1073, boilingK: 1773 },
  acid: { meltingK: 250, boilingK: 350 },
  base: { meltingK: 500, boilingK: 800 },
  ceramic: { meltingK: 2000, boilingK: 3000 },
  polymer: { meltingK: 200, boilingK: 400 },
  'glass-former': { meltingK: 1200, boilingK: 2000 },
  semiconductor: { meltingK: 1500, boilingK: 2400 },
  insulator: { meltingK: 150, boilingK: 250 },
  'inert-gas': { meltingK: 60, boilingK: 90 },
}

function molarMass(facts: Facts): number {
  return facts.entries.reduce((sum, { count, element }) => sum + count * element.atomicMassU, 0)
}

/** Shift the phase boundaries by pressure: +80 K per decade above 1 atm. */
function pressureShift(pressureKPa: number): number {
  const shift = 80 * Math.log10(pressureKPa / DEFAULT_PRESSURE_KPA)
  return Math.max(-300, Math.min(300, shift))
}

function estimatePhase(
  facts: Facts,
  materialClass: MaterialClass,
  conditions: MaterialConditions,
): CategoricalMetric<MaterialPhase> {
  const temperature = conditions.temperatureK ?? DEFAULT_TEMPERATURE_K
  const pressure = conditions.pressureKPa ?? DEFAULT_PRESSURE_KPA

  if (temperature >= PLASMA_THRESHOLD_K) {
    return categorical(
      'plasma',
      'derived',
      `temperature ${temperature} K is above the ${PLASMA_THRESHOLD_K} K plasma threshold`,
      'a cool plasma is still mostly neutral; ionisation is not modelled',
    )
  }

  const shift = pressureShift(pressure)

  if (facts.entries.length === 0) {
    return categorical('unknown', 'unknown', 'no elements to estimate a phase from')
  }

  if (facts.entries.length === 1) {
    const element = facts.entries[0].element
    if (element.meltingPointK !== null && element.boilingPointK !== null) {
      const boiling = element.boilingPointK + shift
      const phase: MaterialPhase =
        temperature < element.meltingPointK
          ? 'solid'
          : temperature < boiling
            ? 'liquid'
            : 'gas'
      return categorical(
        phase,
        'derived',
        'element dataset melting and boiling points',
        `at ${temperature} K and ${pressure} kPa`,
      )
    }
    if (element.phaseAtStp !== 'unknown') {
      return categorical(
        element.phaseAtStp,
        'interpolated',
        'element dataset phase at STP',
        `no melting / boiling point; ${temperature} K treated as near STP`,
      )
    }
    return categorical('unknown', 'unknown', 'no phase data for this element')
  }

  const boundaries =
    materialClass === 'unknown'
      ? { meltingK: 300, boilingK: 500 }
      : PHASE_BOUNDARIES[materialClass]
  const massScale = Math.min(2, Math.max(0.6, (Math.max(molarMass(facts), 1) / 50) ** 0.25))
  let melting = boundaries.meltingK * massScale
  let boiling = boundaries.boilingK * massScale
  if (facts.has('H') && (facts.has('O') || facts.has('N') || facts.has('F'))) {
    // Hydrogen bonding raises melting and boiling points substantially.
    melting += 100
    boiling += 200
  }
  melting += shift
  boiling += shift

  const phase: MaterialPhase =
    temperature < melting ? 'solid' : temperature < boiling ? 'liquid' : 'gas'
  return categorical(
    phase,
    'speculative',
    'heuristic melting / boiling estimate by material class',
    `at ${temperature} K and ${pressure} kPa`,
  )
}

/* -------------------------------------------------------------------------- */
/* Density and hardness                                                       */
/* -------------------------------------------------------------------------- */

/** Fraction of space the atomic spheres fill, by material class. */
const PACKING: Record<MaterialClass, number> = {
  metal: 0.6,
  alloy: 0.6,
  intermetallic: 0.6,
  salt: 0.5,
  acid: 0.4,
  base: 0.45,
  ceramic: 0.22,
  polymer: 0.35,
  'glass-former': 0.25,
  semiconductor: 0.4,
  insulator: 0.3,
  'inert-gas': 0.2,
  unknown: 0.4,
}

function estimateDensity(
  facts: Facts,
  materialClass: MaterialClass,
  phase: MaterialPhase,
  conditions: MaterialConditions,
): Metric {
  const mass = molarMass(facts)
  const temperature = conditions.temperatureK ?? DEFAULT_TEMPERATURE_K
  const pressure = conditions.pressureKPa ?? DEFAULT_PRESSURE_KPA

  if (phase === 'gas' || phase === 'plasma') {
    if (mass === 0) return unknownMetric('g/cm³', 'ideal gas law')
    const gramsPerLitre = (pressure * mass) / (GAS_CONSTANT_L_KPA * temperature)
    return metric(
      Number((gramsPerLitre / 1000).toExponential(3)),
      'g/cm³',
      'derived',
      'ideal gas law at the given temperature and pressure',
      phase === 'plasma' ? 'plasma density varies with ionisation' : 'condensed-phase density is much higher',
    )
  }

  if (facts.entries.length === 1) {
    const element = facts.entries[0].element
    if (element.densityGcm3 !== null) {
      const provenance = element.provenance['densityGcm3']
      return metric(
        element.densityGcm3,
        'g/cm³',
        provenance?.confidence ?? 'derived',
        provenance?.source ?? 'element dataset density',
      )
    }
  }

  let sphereVolumeA3 = 0
  let missingRadius = false
  for (const { count, element } of facts.entries) {
    const radius = element.covalentRadiusPm ?? element.vanDerWaalsRadiusPm
    if (radius === null) {
      missingRadius = true
      continue
    }
    sphereVolumeA3 += (count * (4 / 3) * Math.PI * radius ** 3) / 1e6
  }
  if (sphereVolumeA3 === 0 || mass === 0) {
    return unknownMetric('g/cm³', 'molar-volume estimate', 'no atomic radii available')
  }

  const molarVolumeCm3 = sphereVolumeA3 * AVOGADRO * 1e-24
  const density = (mass * PACKING[materialClass]) / molarVolumeCm3

  return metric(
    Number(density.toFixed(2)),
    'g/cm³',
    missingRadius ? 'speculative' : 'interpolated',
    'molar-volume estimate from covalent radii and a class packing factor',
    missingRadius ? 'some atomic radii are missing' : undefined,
  )
}

const HARDNESS_BASE: Record<MaterialClass, number> = {
  metal: 3.5,
  alloy: 4.5,
  intermetallic: 5,
  salt: 3,
  acid: 2,
  base: 2.5,
  ceramic: 7,
  polymer: 1.5,
  'glass-former': 5.5,
  semiconductor: 6,
  insulator: 1.5,
  'inert-gas': 0.3,
  unknown: 0,
}

function estimateHardness(
  facts: Facts,
  materialClass: MaterialClass,
  phase: MaterialPhase,
  bonding: BondResult,
): Metric {
  if (phase === 'gas' || phase === 'plasma' || phase === 'unknown') {
    return unknownMetric(
      'Mohs',
      'Mohs hardness heuristic',
      `hardness is not meaningful for a ${phase} material`,
    )
  }
  if (materialClass === 'unknown') {
    return unknownMetric('Mohs', 'Mohs hardness heuristic', 'the material class is unknown')
  }

  let value = HARDNESS_BASE[materialClass]

  const orders = bonding.bonds
    .map((bond) => bond.bondOrder.value)
    .filter((order): order is number => order !== null)
  const averageOrder =
    orders.length > 0 ? orders.reduce((sum, order) => sum + order, 0) / orders.length : 1
  value += Math.min(0.5, Math.max(0, averageOrder - 1) * 0.25)

  const ionic = bonding.bonds
    .map((bond) => bond.ionicCharacter.value)
    .filter((character): character is number => character !== null)
  const averageIonic =
    ionic.length > 0 ? ionic.reduce((sum, character) => sum + character, 0) / ionic.length : 0
  if (averageIonic >= 50) value += 0.5

  if (facts.entries.some(({ element }) => element.category === 'alkali-metal')) value -= 1
  if (facts.has('H')) value -= 0.3

  return metric(
    Number(Math.min(9, Math.max(0.2, value)).toFixed(1)),
    'Mohs',
    'speculative',
    'Mohs hardness heuristic by material class and bond character',
  )
}

/* -------------------------------------------------------------------------- */
/* Entry point                                                                */
/* -------------------------------------------------------------------------- */

export function classifyMaterial({
  mix,
  oxidation,
  bonding,
  conditions = {},
}: MaterialInput): MaterialResult {
  const normalized = normalizeMix(mix)
  const entries: Fact[] = []
  const missing: string[] = []

  for (const entry of normalized.entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (element) entries.push({ symbol: entry.symbol, count: entry.count, element })
    else missing.push(entry.symbol)
  }

  const facts = gatherFacts(entries, bonding)
  const hydrogenState = oxidation.assignments.find((assignment) => assignment.symbol === 'H')?.state
  const outcome = classifyClass(facts, hydrogenState ?? null)
  const phase = estimatePhase(facts, outcome.materialClass.value, conditions)

  const warnings: EngineWarning[] = []
  if (missing.length > 0) {
    warnings.push({
      code: 'missing-property',
      severity: 'info',
      title: 'Unknown element in the mix',
      message: `No dataset entry for ${missing.join(', ')}; excluded from the classification.`,
      why: 'The element symbol is not part of the loaded dataset.',
      changes: [],
    })
  }
  if (outcome.materialClass.value === 'unknown') {
    warnings.push({
      code: 'missing-property',
      severity: 'info',
      title: 'No material class matched',
      message: outcome.nearestAnalog
        ? `Nothing scored above ${UNKNOWN_THRESHOLD}; nearest analog is ${outcome.nearestAnalog}.`
        : `Nothing scored above ${UNKNOWN_THRESHOLD} and no class is a close analog.`,
      why: 'The rules did not find a class this combination clearly belongs to.',
      changes: [],
    })
  }

  return {
    materialClass: outcome.materialClass,
    phase,
    densityGcm3: estimateDensity(facts, outcome.materialClass.value, phase.value, conditions),
    hardnessMohs: estimateHardness(facts, outcome.materialClass.value, phase.value, bonding),
    rules: outcome.rules,
    scores: outcome.scores,
    nearestAnalog: outcome.nearestAnalog,
    warnings,
  }
}
