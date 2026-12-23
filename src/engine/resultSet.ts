/**
 * Bounded result sets (EF-45).
 *
 * Turns an element pool into a shortlist: generate combinations lazily,
 * evaluate each one, then rank them with the EF-25 ranking. Bounded by
 * default so the UI never blocks on an unbounded search.
 */

import { evaluateMix, type EngineEvaluation } from './evaluate'
import { generateCombinations } from './generator'
import { rankResults, type RankedResult } from './ranking'
import type { EngineOptions } from './types'

export interface ResultSetOptions {
  pool: string[]
  /** How many combinations to evaluate (defaults to 50). */
  count?: number
  seed?: number
  /** Engine options forwarded to every evaluation. */
  options?: EngineOptions
  /** Hard bounds so the search stays quick; override for deeper runs. */
  maxDistinctElements?: number
  maxAtoms?: number
}

export const DEFAULT_RESULT_COUNT = 50
export const MAX_RESULT_COUNT = 500

/** Generate, evaluate and rank a bounded set of combinations. */
export function buildResultSet({
  pool,
  count = DEFAULT_RESULT_COUNT,
  seed = 0,
  options = {},
  maxDistinctElements = 4,
  maxAtoms = 8,
}: ResultSetOptions): RankedResult[] {
  const limit = Math.max(1, Math.min(MAX_RESULT_COUNT, Math.floor(count)))
  const evaluations: EngineEvaluation[] = []

  const generator = generateCombinations({
    pool,
    seed,
    filter: { maxDistinctElements, maxAtoms },
  })
  for (const mix of generator) {
    evaluations.push(evaluateMix(mix, { ...options, seed }))
    if (evaluations.length >= limit) break
  }

  return rankResults(evaluations, { seed, topN: limit })
}
