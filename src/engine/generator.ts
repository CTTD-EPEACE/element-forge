/**
 * Unbounded combination generator (EF-15).
 *
 * Every possible mix of the element pool is produced exactly once, lazily,
 * ordered by total atom count:
 *
 *   size 1: H, He, Li, ...
 *   size 2: H2, HHe, ...
 *   ...
 *
 * There is no cap: the sequence is infinite (any element may appear any
 * number of times). The pool order is shuffled with a seeded PRNG, so the same
 * seed always yields the same sequence while different seeds explore the space
 * in a different order.
 */

import type { ElementMix } from './mix'

/** Small, fast, deterministic PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher-Yates shuffle driven by the seeded PRNG; never mutates the input. */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const random = mulberry32(seed)
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export interface CombinationFilter {
  /** The mix must contain every one of these symbols. */
  requires?: string[]
  /** The mix must contain none of these symbols. */
  excludes?: string[]
  minDistinctElements?: number
  maxDistinctElements?: number
  minAtoms?: number
  maxAtoms?: number
  /** Largest allowed count of any single element. */
  maxCountPerElement?: number
  /** Extra predicate, e.g. plausibility >= 0.6 from the engine. */
  accept?: (mix: ElementMix) => boolean
}

export interface GeneratorOptions {
  /** Element symbols to draw from; defaults to the caller-provided pool. */
  pool: string[]
  seed?: number
  filter?: CombinationFilter
}

function passes(mix: ElementMix, filter: CombinationFilter): boolean {
  const symbols = mix.entries.map((entry) => entry.symbol)
  const atoms = mix.entries.reduce((sum, entry) => sum + entry.count, 0)

  if (filter.requires && !filter.requires.every((symbol) => symbols.includes(symbol))) return false
  if (filter.excludes && symbols.some((symbol) => filter.excludes!.includes(symbol))) return false
  if (filter.minDistinctElements !== undefined && symbols.length < filter.minDistinctElements)
    return false
  if (filter.maxDistinctElements !== undefined && symbols.length > filter.maxDistinctElements)
    return false
  if (filter.minAtoms !== undefined && atoms < filter.minAtoms) return false
  if (filter.maxAtoms !== undefined && atoms > filter.maxAtoms) return false
  if (
    filter.maxCountPerElement !== undefined &&
    mix.entries.some((entry) => entry.count > filter.maxCountPerElement!)
  )
    return false
  if (filter.accept && !filter.accept(mix)) return false
  return true
}

/**
 * Yield all index multisets of a given size from `pool`, in lexicographic
 * order. Indices are non-decreasing, so each multiset appears exactly once.
 */
function* indexMultisets(
  poolSize: number,
  size: number,
  start = 0,
  prefix: number[] = [],
): Generator<number[]> {
  if (prefix.length === size) {
    yield prefix
    return
  }
  for (let i = start; i < poolSize; i++) {
    prefix.push(i)
    yield* indexMultisets(poolSize, size, i, prefix)
    prefix.pop()
  }
}

/** Turn an index multiset into a normalized mix with counts. */
function toMix(pool: string[], indices: number[]): ElementMix {
  const counts = new Map<string, number>()
  for (const index of indices) {
    const symbol = pool[index]
    counts.set(symbol, (counts.get(symbol) ?? 0) + 1)
  }
  return {
    entries: [...counts.entries()]
      .map(([symbol, count]) => ({ symbol, count }))
      .sort((a, b) => a.symbol.localeCompare(b.symbol)),
  }
}

/**
 * Lazily generate every combination of the pool that passes the filter.
 * The sequence is infinite unless a filter bounds it.
 */
export function* generateCombinations({
  pool,
  seed = 0,
  filter = {},
}: GeneratorOptions): Generator<ElementMix> {
  if (pool.length === 0) return
  const order = seededShuffle(pool, seed)
  // A maxAtoms filter also bounds the enumeration: stop growing instead of
  // looping forever on a filter that can never pass again.
  const maxSize = filter.maxAtoms ?? Number.POSITIVE_INFINITY
  for (let size = 1; size <= maxSize; size++) {
    for (const indices of indexMultisets(order.length, size)) {
      const mix = toMix(order, indices)
      if (passes(mix, filter)) yield mix
    }
  }
}

/** Collect the first `count` matches - the only place generation stops. */
export function takeCombinations(
  generator: Generator<ElementMix>,
  count: number,
): ElementMix[] {
  const result: ElementMix[] = []
  for (const mix of generator) {
    result.push(mix)
    if (result.length >= count) break
  }
  return result
}
