/**
 * Oxidation-state assignment (EF-12).
 *
 * Strategy, in order:
 *
 * 1. Candidate states per element come from the dataset's observed states,
 *    always plus zero (an element is always allowed to be uncharged).
 * 2. Candidates are ranked by preference: common before uncommon before
 *    exotic, a sign matching the element's metal/nonmetal role, then the
 *    smallest magnitude.
 * 3. A bounded depth-first search picks one state per element so the weighted
 *    sum is exactly zero when possible, otherwise as close to zero as the
 *    available states allow.
 *
 * Exotic or unobserved assignments are never rejected - they are returned
 * with `speculative` confidence and an `exotic-oxidation-state` warning that
 * records why it happened and what changed (before -> after).
 */

import type { Confidence, Element, ElementCategory } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import { formatMix, normalizeMix, type ElementMix } from './mix'
import type { EngineWarning, OxidationAssignment, OxidationOrigin } from './types'

/** Upper bound on search nodes, so huge mixes always terminate quickly. */
const MAX_SEARCH_NODES = 200_000

interface Candidate {
  state: number
  origin: OxidationOrigin
  confidence: Confidence
  /** Lower is preferred; the search minimises the summed score. */
  score: number
  note?: string
}

interface Entry {
  symbol: string
  count: number
  element: Element
  candidates: Candidate[]
}

export interface OxidationResult {
  assignments: OxidationAssignment[]
  /** Weighted sum of the assigned states; 0 for a neutral formula. */
  netCharge: number
  warnings: EngineWarning[]
}

/** "+3", "-1", "0". */
export function formatOxidationState(state: number): string {
  return state === 0 ? '0' : state > 0 ? `+${state}` : `${state}`
}

type Role = 'metal' | 'nonmetal' | 'amphoteric'

function roleOf(category: ElementCategory): Role {
  switch (category) {
    case 'alkali-metal':
    case 'alkaline-earth-metal':
    case 'transition-metal':
    case 'post-transition-metal':
    case 'lanthanide':
    case 'actinide':
      return 'metal'
    case 'nonmetal':
    case 'halogen':
    case 'noble-gas':
      return 'nonmetal'
    default:
      return 'amphoteric'
  }
}

const OCCURRENCE_RANK = { common: 0, uncommon: 1, exotic: 2 } as const

function originFor(occurrence: keyof typeof OCCURRENCE_RANK): OxidationOrigin {
  if (occurrence === 'common') return 'dataset-common'
  if (occurrence === 'uncommon') return 'dataset-uncommon'
  return 'dataset-exotic'
}

/** 0 when the sign fits the expected one, 1 for neutral, 2 when it opposes. */
function signPenalty(expected: number, state: number): number {
  if (state === 0) return 1
  if (expected === 0) return 1
  return Math.sign(state) === expected ? 0 : 2
}

/**
 * Expected sign of an element's oxidation state inside a mix: the most
 * electronegative element prefers a negative state, the least prefers a
 * positive one, everything in between prefers neutral. Elements without a
 * Pauling value fall back to their metal/nonmetal role.
 */
function expectedSign(element: Element, peers: Element[]): number {
  const fallback = roleOf(element.category) === 'metal' ? 1 : -1
  if (element.electronegativityPauling === null) return fallback

  const values = peers
    .map((peer) => peer.electronegativityPauling)
    .filter((value): value is number => value !== null)
  if (values.length < 2) return 0

  const min = Math.min(...values)
  const max = Math.max(...values)
  if (max === min) return 0
  if (element.electronegativityPauling === max) return -1
  if (element.electronegativityPauling === min) return 1
  return 0
}

function candidatesFor(element: Element, peers: Element[], forced?: number): Candidate[] {
  const expected = expectedSign(element, peers)
  const observed = new Map(element.oxidationStates.map((s) => [s.value, s.occurrence]))

  if (forced !== undefined) {
    const occurrence = observed.get(forced)
    return [
      {
        state: forced,
        origin: 'forced',
        confidence: occurrence === undefined || occurrence === 'exotic' ? 'speculative' : 'derived',
        score: occurrence === undefined ? 500 : OCCURRENCE_RANK[occurrence] * 100 + Math.abs(forced),
        note:
          occurrence === undefined
            ? 'forced - never observed for this element'
            : `forced (${occurrence} state)`,
      },
    ]
  }

  const candidates: Candidate[] = element.oxidationStates.map(({ value, occurrence }) => ({
    state: value,
    origin: originFor(occurrence),
    confidence: occurrence === 'exotic' ? 'speculative' : 'derived',
    score: OCCURRENCE_RANK[occurrence] * 100 + signPenalty(expected, value) * 10 + Math.abs(value),
    note:
      occurrence === 'exotic'
        ? 'exotic state'
        : occurrence === 'uncommon'
          ? 'uncommon state'
          : undefined,
  }))

  if (!observed.has(0)) {
    candidates.push({
      state: 0,
      origin: 'charge-balance',
      confidence: 'derived',
      score: 100 + signPenalty(expected, 0) * 10,
      note: 'zero-valent',
    })
  }

  return candidates.sort((a, b) => a.score - b.score || a.state - b.state)
}

interface SearchResult {
  picks: Candidate[]
  netCharge: number
  cost: number
}

/**
 * Bounded DFS. First tries to hit net charge exactly zero with the cheapest
 * assignment; if that is impossible, minimises |net charge| and then cost.
 */
function search(entries: Entry[]): SearchResult {
  const n = entries.length
  const remainingMin = new Array<number>(n + 1).fill(0)
  const remainingMax = new Array<number>(n + 1).fill(0)

  for (let i = n - 1; i >= 0; i--) {
    const entry = entries[i]
    const states = entry.candidates.map((c) => c.state)
    remainingMin[i] = remainingMin[i + 1] + entry.count * Math.min(...states)
    remainingMax[i] = remainingMax[i + 1] + entry.count * Math.max(...states)
  }

  const picks: Candidate[] = []
  let nodes = 0

  // Pass 1: exact charge balance, cheapest assignment.
  // Held in arrays so the assignments made inside the DFS closure are visible
  // to TypeScript's control-flow analysis.
  const exact: { picks: Candidate[]; cost: number }[] = []

  const searchExact = (i: number, charge: number, cost: number): void => {
    if (nodes++ > MAX_SEARCH_NODES) return
    if (exact.length > 0 && cost >= exact[0].cost) return
    if (i === n) {
      if (charge === 0) exact.push({ picks: picks.slice(), cost })
      return
    }
    if (charge + remainingMax[i] < 0 || charge + remainingMin[i] > 0) return

    for (const candidate of entries[i].candidates) {
      picks.push(candidate)
      searchExact(i + 1, charge + entries[i].count * candidate.state, cost + candidate.score)
      picks.pop()
      if (nodes > MAX_SEARCH_NODES) return
    }
  }

  searchExact(0, 0, 0)
  if (exact.length > 0) {
    return {
      picks: exact[0].picks,
      netCharge: 0,
      cost: exact[0].cost,
    }
  }

  // Pass 2: closest to neutral when no exact balance exists.
  const closest: SearchResult[] = []
  nodes = 0

  const searchClosest = (i: number, charge: number, cost: number): void => {
    if (nodes++ > MAX_SEARCH_NODES) return
    if (i === n) {
      const total = Math.abs(charge) * 1000 + cost
      if (closest.length === 0 || total < closest[0].cost) {
        closest[0] = { picks: picks.slice(), netCharge: charge, cost: total }
      }
      return
    }

    for (const candidate of entries[i].candidates) {
      picks.push(candidate)
      searchClosest(i + 1, charge + entries[i].count * candidate.state, cost + candidate.score)
      picks.pop()
      if (nodes > MAX_SEARCH_NODES) return
    }
  }

  searchClosest(0, 0, 0)
  return (
    closest[0] ?? { picks: entries.map((e) => e.candidates[0]), netCharge: 0, cost: 0 }
  )
}

/** The element's most representative state, used as the "before" value. */
function mostCommonState(element: Element): number | null {
  const common = element.oxidationStates.filter((s) => s.occurrence === 'common')
  const pool = common.length > 0 ? common : element.oxidationStates
  if (pool.length === 0) return null
  return pool.reduce((best, s) => (Math.abs(s.value) < Math.abs(best.value) ? s : best)).value
}

function exoticWarning(entry: Entry, candidate: Candidate): EngineWarning {
  const observed = entry.element.oxidationStates
    .map((s) => formatOxidationState(s.value))
    .join(', ')
  const reason =
    candidate.origin === 'forced'
      ? 'You forced this state.'
      : candidate.origin === 'charge-balance'
        ? 'Charge balance required this state.'
        : 'This state is exotic for the element.'

  return {
    code: 'exotic-oxidation-state',
    severity: 'exotic',
    title: `${entry.symbol} in an unusual state ${formatOxidationState(candidate.state)}`,
    message: `${entry.element.name} was assigned ${formatOxidationState(candidate.state)}; its observed states are ${observed}.`,
    why: `${reason} The result is still shown, but treat it as speculative.`,
    changes: [
      {
        path: `oxidation.${entry.symbol}.state`,
        label: `${entry.symbol} oxidation state`,
        before: mostCommonState(entry.element),
        after: candidate.state,
      },
    ],
    atoms: [entry.symbol],
    explanationKey: 'exotic-oxidation-state',
  }
}

/**
 * Assign one oxidation state per element in the mix.
 *
 * `forced` lets the caller pin states (e.g. `{ Fe: 6 }`); forced states are
 * always honoured, even when no charge balance is possible.
 */
export function assignOxidationStates(
  mix: ElementMix,
  forced: Record<string, number> = {},
): OxidationResult {
  const warnings: EngineWarning[] = []
  const resolved: { symbol: string; count: number; element: Element }[] = []

  for (const { symbol, count } of normalizeMix(mix).entries) {
    const element = elementsBySymbol.get(symbol)
    if (!element) {
      warnings.push({
        code: 'missing-property',
        severity: 'caution',
        title: `Unknown element ${symbol}`,
        message: `${symbol} is not in the element dataset, so its oxidation states are unknown.`,
        why: 'The symbol does not match any of the 118 known elements.',
        changes: [],
      })
      continue
    }
    resolved.push({ symbol, count, element })
  }

  // All peers are known before ranking, so an element can be compared with
  // the whole mix (the most electronegative atom prefers a negative state).
  const peers = resolved.map((entry) => entry.element)
  const entries: Entry[] = resolved.map((entry) => ({
    ...entry,
    candidates: candidatesFor(entry.element, peers, forced[entry.symbol]),
  }))

  if (entries.length === 0) {
    return { assignments: [], netCharge: 0, warnings }
  }

  const result = search(entries)
  const assignments: OxidationAssignment[] = entries.map((entry, index) => {
    const candidate = result.picks[index]
    const occurrence = entry.element.oxidationStates.find(
      (s) => s.value === candidate.state,
    )?.occurrence

    if (candidate.state !== 0 && (occurrence === 'exotic' || occurrence === undefined)) {
      warnings.push(exoticWarning(entry, candidate))
    }

    return {
      symbol: entry.symbol,
      state: candidate.state,
      origin: candidate.origin,
      confidence: candidate.confidence,
      note: candidate.note,
    }
  })

  if (result.netCharge !== 0) {
    warnings.push({
      code: 'charge-imbalance',
      severity: 'caution',
      title: `Net charge ${formatOxidationState(result.netCharge)}`,
      message: `No combination of available oxidation states makes ${formatMix(mix)} neutral.`,
      why: 'The stoichiometry does not match the states these elements can take.',
      changes: [
        {
          path: 'metrics.netCharge',
          label: 'Net charge',
          before: 0,
          after: result.netCharge,
        },
      ],
    })
  }

  return { assignments, netCharge: result.netCharge, warnings }
}
