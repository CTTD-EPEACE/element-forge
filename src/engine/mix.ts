/**
 * Element mix utilities.
 *
 * A mix is a multiset of elements: the same element can appear many times,
 * and there is no cap on the number of entries. The chemistry engine consumes
 * normalized mixes only.
 */

export interface ElementMixEntry {
  /** Element symbol, e.g. "Fe". */
  symbol: string
  /** Positive integer count. */
  count: number
}

export interface ElementMix {
  entries: ElementMixEntry[]
}

/** Merge duplicate symbols, drop non-positive counts and sort by symbol. */
export function normalizeMix(mix: ElementMix): ElementMix {
  const counts = new Map<string, number>()

  for (const entry of mix.entries) {
    if (!Number.isInteger(entry.count) || entry.count <= 0) continue
    counts.set(entry.symbol, (counts.get(entry.symbol) ?? 0) + entry.count)
  }

  return {
    entries: [...counts.entries()]
      .map(([symbol, count]) => ({ symbol, count }))
      .sort((a, b) => a.symbol.localeCompare(b.symbol)),
  }
}

export function totalAtoms(mix: ElementMix): number {
  return normalizeMix(mix).entries.reduce((sum, entry) => sum + entry.count, 0)
}

export function distinctElements(mix: ElementMix): number {
  return normalizeMix(mix).entries.length
}

/** Human-readable formula in first-appearance order, e.g. "H2O", "Fe2C". */
export function formatMix(mix: ElementMix): string {
  const counts = new Map<string, number>()

  for (const entry of mix.entries) {
    if (!Number.isInteger(entry.count) || entry.count <= 0) continue
    counts.set(entry.symbol, (counts.get(entry.symbol) ?? 0) + entry.count)
  }

  return [...counts.entries()]
    .map(([symbol, count]) => `${symbol}${count > 1 ? count : ''}`)
    .join('')
}
