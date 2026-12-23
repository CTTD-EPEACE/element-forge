/**
 * Result browser logic (EF-45): search / filter / sort plus the virtual-list
 * window math. Pure so it can be tested at 10k results without a browser.
 */

import type { Confidence, Hazard } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { RankedResult } from '../engine/ranking'
import { compareConfidence } from '../engine/metric'
import type { MaterialClass } from '../engine/types'

export const RESULT_SORTS = ['rank', 'energy', 'mass', 'plausibility'] as const
export type ResultSort = (typeof RESULT_SORTS)[number]

export const RESULT_SORT_LABELS: Record<ResultSort, string> = {
  rank: 'Rank',
  energy: 'Energy (ΔH)',
  mass: 'Mass',
  plausibility: 'Plausibility',
}

export interface ResultFilters {
  query: string
  materialClass: MaterialClass | 'all'
  minConfidence: Confidence | 'all'
  hazard: Hazard | 'all'
}

export const DEFAULT_RESULT_FILTERS: ResultFilters = {
  query: '',
  materialClass: 'all',
  minConfidence: 'all',
  hazard: 'all',
}

/** Molar mass of one mix in unified atomic mass units. */
export function mixMass(result: RankedResult): number {
  return result.evaluation.mix.entries.reduce(
    (sum, entry) => sum + entry.count * (elementsBySymbol.get(entry.symbol)?.atomicMassU ?? 0),
    0,
  )
}

export function filterResults(
  results: RankedResult[],
  filters: ResultFilters,
): RankedResult[] {
  const query = filters.query.trim().toLowerCase()
  return results.filter((result) => {
    const evaluation = result.evaluation

    if (query) {
      const matchesFormula = result.formula.toLowerCase().includes(query)
      const matchesElement = evaluation.mix.entries.some((entry) => {
        const element = elementsBySymbol.get(entry.symbol)
        return (
          entry.symbol.toLowerCase().includes(query) ||
          (element?.name.toLowerCase().includes(query) ?? false)
        )
      })
      if (!matchesFormula && !matchesElement) return false
    }

    if (
      filters.materialClass !== 'all' &&
      evaluation.material.materialClass.value !== filters.materialClass
    ) {
      return false
    }

    if (
      filters.minConfidence !== 'all' &&
      compareConfidence(evaluation.confidence.summary.aggregate, filters.minConfidence) > 0
    ) {
      return false
    }

    if (
      filters.hazard !== 'all' &&
      !evaluation.hazards.flags.some((flag) => flag.kind === filters.hazard)
    ) {
      return false
    }

    return true
  })
}

export function sortResults(results: RankedResult[], sort: ResultSort): RankedResult[] {
  const copy = [...results]
  switch (sort) {
    case 'rank':
      return copy.sort((a, b) => a.rank - b.rank)
    case 'energy':
      return copy.sort(
        (a, b) =>
          (a.evaluation.thermodynamics.metrics.enthalpyKjMol.value ?? Number.POSITIVE_INFINITY) -
          (b.evaluation.thermodynamics.metrics.enthalpyKjMol.value ?? Number.POSITIVE_INFINITY),
      )
    case 'mass':
      return copy.sort((a, b) => mixMass(a) - mixMass(b))
    case 'plausibility':
      return copy.sort(
        (a, b) =>
          (b.evaluation.plausibility.plausibility.value ?? 0) -
          (a.evaluation.plausibility.plausibility.value ?? 0),
      )
  }
}

export interface VirtualWindowInput {
  count: number
  scrollTop: number
  rowHeight: number
  viewportHeight: number
  overscan?: number
}

export interface VirtualWindow {
  /** First mounted row (inclusive). */
  start: number
  /** Last mounted row (exclusive). */
  end: number
  /** Pixel offset of the mounted block. */
  offset: number
  totalHeight: number
}

/** Only the rows near the viewport are mounted, however long the list is. */
export function virtualWindow({
  count,
  scrollTop,
  rowHeight,
  viewportHeight,
  overscan = 3,
}: VirtualWindowInput): VirtualWindow {
  const safeRowHeight = Math.max(1, rowHeight)
  const first = Math.floor(Math.max(0, scrollTop) / safeRowHeight)
  const visible = Math.ceil(viewportHeight / safeRowHeight) + 1
  const start = Math.max(0, Math.min(count, first - overscan))
  const end = Math.max(start, Math.min(count, first + visible + overscan))
  return { start, end, offset: start * safeRowHeight, totalHeight: count * safeRowHeight }
}
