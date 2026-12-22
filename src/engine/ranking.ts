/**
 * Result ranking, dedupe and top-N selection (EF-25).
 *
 * A stream of combinations is turned into a shortlist:
 *
 * - Each result is scored from three normalised components: plausibility
 *   (EF-14), stability (ΔG plus corrosion resistance) and interest / novelty
 *   (synthetic, radioactive or rare elements, unknown classes, exotic bonds).
 * - Results are deduped by a canonical bond-graph key: the sorted atom
 *   multiset plus the sorted edge list with bond orders. Two evaluations of the
 *   same structure collapse to one entry, whichever order they arrive in.
 * - Ordering is score-descending with a seeded tie-break, so the same seed
 *   always yields the same ranking and different seeds only reshuffle ties.
 *
 * The ranked entries keep the full evaluation, so the 3D carousel can consume
 * the top-N directly.
 */

import { elementsBySymbol } from '../data/elements'
import type { EngineEvaluation } from './evaluate'
import { mulberry32 } from './generator'
import type { BondResult } from './bonding'
import { normalizeMix, type ElementMix } from './mix'

export interface RankWeights {
  plausibility: number
  stability: number
  interest: number
}

export interface RankingComponents {
  plausibility: number
  stability: number
  interest: number
}

export const DEFAULT_RANK_WEIGHTS: RankWeights = {
  plausibility: 0.5,
  stability: 0.3,
  interest: 0.2,
}

export interface RankOptions {
  /** Keep only the best N entries; defaults to all. */
  topN?: number
  /** Seed for the deterministic tie-break. */
  seed?: number
  /** Override the component weights; they are normalised to sum to 1. */
  weights?: Partial<RankWeights>
}

export interface RankedResult {
  /** 1-based position in the shortlist. */
  rank: number
  mix: ElementMix
  formula: string
  /** Weighted 0..1 score. */
  score: number
  components: RankingComponents
  /** Canonical bond-graph key used for dedupe. */
  canonical: string
  /** Why this result ranks where it does. */
  explanation: string[]
  /** Full evaluation so downstream views (3D carousel, tables) need nothing else. */
  evaluation: EngineEvaluation
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/**
 * Canonical form of the bond graph: sorted atom multiset plus sorted edges
 * (endpoints sorted, bond order fixed to two decimals).
 */
export function canonicalBondGraph(mix: ElementMix, bonding: BondResult): string {
  const atoms = normalizeMix(mix)
    .entries.flatMap(({ symbol, count }) => Array.from({ length: count }, () => symbol))
    .sort()

  const edges = bonding.bonds
    .map((bond) => {
      const [a, b] = [...bond.pair].sort()
      const order = (bond.bondOrder.value ?? 1).toFixed(2)
      return `${a}-${b}:${order}`
    })
    .sort()

  return `${atoms.join('.')}|${edges.join(',')}`
}

function stabilityOf(evaluation: EngineEvaluation): number {
  const gibbs = evaluation.thermodynamics.metrics.gibbsKjMol.value
  const thermodynamic = gibbs === null ? 0.5 : clamp01(0.5 - gibbs / 200)
  const corrosion = evaluation.reactivity.corrosionResistance.value ?? 0.5
  return clamp01(0.6 * thermodynamic + 0.4 * corrosion)
}

function interestOf(evaluation: EngineEvaluation): { score: number; drivers: string[] } {
  let score = 0.15
  const drivers: string[] = []

  for (const entry of evaluation.mix.entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (!element) continue
    if (!element.occursNaturally) {
      score += 0.25
      drivers.push(`${element.symbol} is synthetic`)
    }
    if (element.radioactive) {
      score += 0.15
      drivers.push(`${element.symbol} is radioactive`)
    }
    if (element.crustAbundancePpm !== null && element.crustAbundancePpm < 1) {
      score += 0.15
      drivers.push(`${element.symbol} is rare in the crust`)
    }
  }

  if (evaluation.material.materialClass.value === 'unknown') {
    score += 0.15
    drivers.push('the material class is unknown')
  }
  if (evaluation.material.materialClass.value === 'intermetallic') {
    score += 0.1
    drivers.push('an intermetallic phase is unusual')
  }
  if (evaluation.bonding.bonds.some((bond) => (bond.bondOrder.value ?? 1) < 0)) {
    score += 0.2
    drivers.push('a negative bond order is exotic')
  }
  if (evaluation.reactivity.incompatibilities.length > 0) {
    score += 0.1
    drivers.push('the mix contains incompatible partners')
  }

  const warningKinds = new Set(evaluation.warnings.map((warning) => warning.code)).size
  if (warningKinds > 0) {
    score += Math.min(0.2, warningKinds * 0.05)
    drivers.push(`${warningKinds} distinct warning kind${warningKinds === 1 ? '' : 's'}`)
  }

  return { score: clamp01(score), drivers }
}

function normalizeWeights(weights: RankWeights): RankWeights {
  const total = weights.plausibility + weights.stability + weights.interest
  if (total <= 0) return { ...DEFAULT_RANK_WEIGHTS }
  return {
    plausibility: weights.plausibility / total,
    stability: weights.stability / total,
    interest: weights.interest / total,
  }
}

/** FNV-1a hash, used to spread canonical keys across the seed space. */
function stringHash(value: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

function tieBreak(canonical: string, seed: number): number {
  return mulberry32((stringHash(canonical) ^ seed) >>> 0)()
}

function explain(
  evaluation: EngineEvaluation,
  components: RankingComponents,
  interestDrivers: string[],
): string[] {
  const reasons = [
    `plausibility ${components.plausibility.toFixed(2)} from charge balance, octet and bond health`,
  ]

  const gibbs = evaluation.thermodynamics.metrics.gibbsKjMol.value
  const corrosion = evaluation.reactivity.corrosionResistance.value
  reasons.push(
    gibbs !== null
      ? `stability ${components.stability.toFixed(2)} (ΔG = ${gibbs} kJ/mol, corrosion resistance ${corrosion ?? 'unknown'})`
      : `stability ${components.stability.toFixed(2)} from corrosion resistance (no ΔG estimate)`,
  )

  if (interestDrivers.length > 0) {
    reasons.push(`interest ${components.interest.toFixed(2)}: ${interestDrivers.slice(0, 3).join('; ')}`)
  } else {
    reasons.push(`interest ${components.interest.toFixed(2)}: a common, well-understood composition`)
  }

  return reasons
}

/**
 * Score, dedupe and rank evaluations. The input order never matters: results
 * are deduped by canonical structure and ordered by score with a seeded
 * tie-break.
 */
export function rankResults(
  results: readonly EngineEvaluation[],
  options: RankOptions = {},
): RankedResult[] {
  const weights = normalizeWeights({ ...DEFAULT_RANK_WEIGHTS, ...options.weights })
  const seed = options.seed ?? 0

  const seen = new Set<string>()
  const unique: { evaluation: EngineEvaluation; canonical: string }[] = []
  for (const evaluation of results) {
    const canonical = canonicalBondGraph(evaluation.mix, evaluation.bonding)
    if (seen.has(canonical)) continue
    seen.add(canonical)
    unique.push({ evaluation, canonical })
  }

  const scored = unique.map(({ evaluation, canonical }) => {
    const plausibility = evaluation.plausibility.plausibility.value ?? 0
    const stability = stabilityOf(evaluation)
    const interest = interestOf(evaluation)
    const components: RankingComponents = { plausibility, stability, interest: interest.score }
    const score =
      weights.plausibility * plausibility +
      weights.stability * stability +
      weights.interest * interest.score
    return {
      evaluation,
      canonical,
      components,
      interestDrivers: interest.drivers,
      score,
      tie: tieBreak(canonical, seed),
    }
  })

  scored.sort(
    (a, b) =>
      b.score - a.score || a.tie - b.tie || a.canonical.localeCompare(b.canonical),
  )

  const top = options.topN === undefined ? scored : scored.slice(0, Math.max(0, options.topN))

  return top.map((item, index) => ({
    rank: index + 1,
    mix: item.evaluation.mix,
    formula: item.evaluation.formula,
    score: Number(item.score.toFixed(4)),
    components: item.components,
    canonical: item.canonical,
    explanation: explain(item.evaluation, item.components, item.interestDrivers),
    evaluation: item.evaluation,
  }))
}
