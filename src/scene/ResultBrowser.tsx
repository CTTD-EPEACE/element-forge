import { useMemo, useRef, useState } from 'react'
import type { Confidence } from '../data/element'
import { HAZARDS } from '../data/element'
import type { RankedResult } from '../engine/ranking'
import { MATERIAL_CLASSES } from '../engine/types'
import {
  DEFAULT_RESULT_FILTERS,
  filterResults,
  RESULT_SORTS,
  RESULT_SORT_LABELS,
  sortResults,
  virtualWindow,
  type ResultFilters,
  type ResultSort,
} from './resultList'

const CONFIDENCES: Confidence[] = [
  'measured',
  'derived',
  'interpolated',
  'speculative',
  'unknown',
]

interface ResultBrowserProps {
  results: RankedResult[]
  selectedCanonical?: string | null
  onSelect: (result: RankedResult) => void
  rowHeight?: number
  viewportHeight?: number
}

/** Virtualized, searchable, filterable result list (EF-45). */
export default function ResultBrowser({
  results,
  selectedCanonical = null,
  onSelect,
  rowHeight = 52,
  viewportHeight = 320,
}: ResultBrowserProps) {
  const [filters, setFilters] = useState<ResultFilters>(DEFAULT_RESULT_FILTERS)
  const [sort, setSort] = useState<ResultSort>('rank')
  const [scrollTop, setScrollTop] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const view = useMemo(
    () => sortResults(filterResults(results, filters), sort),
    [results, filters, sort],
  )
  const windowData = virtualWindow({
    count: view.length,
    scrollTop,
    rowHeight,
    viewportHeight,
  })

  function update<K extends keyof ResultFilters>(key: K, value: ResultFilters[K]) {
    setFilters((current) => ({ ...current, [key]: value }))
    setScrollTop(0)
    if (listRef.current) listRef.current.scrollTop = 0
  }

  function reset() {
    setFilters(DEFAULT_RESULT_FILTERS)
    setSort('rank')
    setScrollTop(0)
    if (listRef.current) listRef.current.scrollTop = 0
  }

  function step(direction: 1 | -1) {
    if (view.length === 0) return
    const current = view.findIndex((result) => result.canonical === selectedCanonical)
    const next = Math.max(0, Math.min(view.length - 1, (current < 0 ? 0 : current) + direction))
    onSelect(view[next])

    const list = listRef.current
    if (list) {
      const top = next * rowHeight
      if (top < list.scrollTop) list.scrollTop = top
      else if (top + rowHeight > list.scrollTop + viewportHeight) {
        list.scrollTop = top + rowHeight - viewportHeight
      }
    }
  }

  const fieldClass =
    'rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] text-slate-700 outline-none focus:border-sky-500'

  return (
    <section
      aria-label="Result browser"
      className="rounded-lg border border-slate-300 bg-white p-2"
    >
      <div className="flex flex-wrap gap-1">
        <input
          aria-label="Search results"
          placeholder="Search element or formula"
          value={filters.query}
          onChange={(event) => update('query', event.target.value)}
          className={`${fieldClass} min-w-40 flex-1`}
        />
        <select
          aria-label="Filter by material class"
          value={filters.materialClass}
          onChange={(event) =>
            update('materialClass', event.target.value as ResultFilters['materialClass'])
          }
          className={fieldClass}
        >
          <option value="all">All classes</option>
          {MATERIAL_CLASSES.map((materialClass) => (
            <option key={materialClass} value={materialClass}>
              {materialClass}
            </option>
          ))}
        </select>
        <select
          aria-label="Minimum confidence"
          value={filters.minConfidence}
          onChange={(event) =>
            update('minConfidence', event.target.value as ResultFilters['minConfidence'])
          }
          className={fieldClass}
        >
          <option value="all">Any confidence</option>
          {CONFIDENCES.map((confidence) => (
            <option key={confidence} value={confidence}>
              ≥ {confidence}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by hazard"
          value={filters.hazard}
          onChange={(event) =>
            update('hazard', event.target.value as ResultFilters['hazard'])
          }
          className={fieldClass}
        >
          <option value="all">Any hazard</option>
          {HAZARDS.map((hazard) => (
            <option key={hazard} value={hazard}>
              {hazard}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort results"
          value={sort}
          onChange={(event) => setSort(event.target.value as ResultSort)}
          className={fieldClass}
        >
          {RESULT_SORTS.map((option) => (
            <option key={option} value={option}>
              Sort: {RESULT_SORT_LABELS[option]}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={reset}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Reset
        </button>
      </div>

      <p aria-live="polite" className="mt-1 text-[11px] text-slate-500">
        {view.length} of {results.length} results
      </p>

      {view.length === 0 ? (
        <p className="mt-1 text-[11px] text-slate-500">No results match the filters.</p>
      ) : (
        <div
          ref={listRef}
          role="listbox"
          aria-label="Results"
          tabIndex={0}
          aria-activedescendant={
            selectedCanonical ? `result-${selectedCanonical}` : undefined
          }
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              step(event.key === 'ArrowDown' ? 1 : -1)
            }
          }}
          style={{ height: viewportHeight }}
          className="relative mt-1 overflow-y-auto rounded border border-slate-200 outline-none focus-visible:border-sky-500"
        >
          <div style={{ height: windowData.totalHeight, position: 'relative' }}>
            <div style={{ transform: `translateY(${windowData.offset}px)` }}>
              {view.slice(windowData.start, windowData.end).map((result) => {
                const selected = result.canonical === selectedCanonical
                const evaluation = result.evaluation
                return (
                  <div
                    key={result.canonical}
                    id={`result-${result.canonical}`}
                    role="option"
                    aria-selected={selected}
                    onClick={() => onSelect(result)}
                    style={{ height: rowHeight }}
                    className={`flex cursor-pointer flex-col justify-center border-b border-slate-100 px-2 ${
                      selected ? 'bg-sky-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-baseline gap-2 text-[11px]">
                      <span className="w-7 font-semibold text-slate-500">#{result.rank}</span>
                      <span className="font-semibold text-slate-900">{result.formula}</span>
                      <span className="text-slate-500">
                        {evaluation.material.materialClass.value}
                      </span>
                      <span className="ml-auto text-slate-500">
                        score {result.score.toFixed(2)}
                      </span>
                      <span className="text-slate-400">
                        {evaluation.hazards.overallSeverity}
                      </span>
                    </div>
                    <div className="pl-9 text-[10px] text-slate-500">
                      ΔH {evaluation.thermodynamics.metrics.enthalpyKjMol.value ?? 'unknown'} kJ/mol
                      · confidence {evaluation.confidence.summary.aggregate}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
