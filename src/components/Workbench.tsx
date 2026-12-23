import type { DragEvent } from 'react'
import { useMemo, useState } from 'react'
import { elementsBySymbol } from '../data/elements'
import { DEFAULT_CONDITIONS, type ExperimentConditions } from '../engine/conditions'
import { MAX_COMPARE, addPin, movePin, removePin } from '../engine/compare'
import { evaluateMix } from '../engine/evaluate'
import { distinctElements, formatMix, totalAtoms } from '../engine/mix'
import type { RankedResult } from '../engine/ranking'
import { buildResultSet } from '../engine/resultSet'
import { track } from '../lib/analytics'
import { buildSceneGraph } from '../scene/graph'
import CollectionPanel from '../scene/CollectionPanel'
import CompareTray from '../scene/CompareTray'
import FactorDashboard from '../scene/FactorDashboard'
import FormationPlayer from '../scene/FormationPlayer'
import LatticePreview from '../scene/LatticePreview'
import MatterStatePanel from '../scene/MatterStatePanel'
import ReactionProgress from '../scene/ReactionProgress'
import ReportPanel from '../scene/ReportPanel'
import ResultBrowser from '../scene/ResultBrowser'
import ShieldCheck from '../scene/ShieldCheck'
import StructurePreview from '../scene/StructurePreview'
import DiffPlayer from '../scene/DiffPlayer'
import ExportPanel from '../scene/ExportPanel'
import HistoryPanel from '../scene/HistoryPanel'
import VerdictPanel from '../scene/VerdictPanel'
import WarningBadges from '../scene/WarningBadges'
import WarningPanel from '../scene/WarningPanel'
import ExperimentConfig from './ExperimentConfig'
import { useWorkbench, type WorkbenchEntry } from '../store/workbench'

export default function Workbench() {
  const { entries, add, increment, decrement, remove, clear, setEntries } = useWorkbench()
  const [previewMode, setPreviewMode] = useState<
    | 'structure'
    | 'lattice'
    | 'formation'
    | 'factors'
    | 'verdict'
    | 'diff'
    | 'progress'
    | 'compare'
    | 'export'
    | 'history'
    | 'states'
    | 'browser'
    | 'collections'
    | 'report'
    | 'shield'
  >('structure')
  const [baselineEntries, setBaselineEntries] = useState<WorkbenchEntry[] | null>(null)
  const [conditions, setConditions] = useState<ExperimentConditions>({ ...DEFAULT_CONDITIONS })
  const [pins, setPins] = useState<ReturnType<typeof evaluateMix>[]>([])
  const [hoveredSymbol, setHoveredSymbol] = useState<string | null>(null)
  const [resultSet, setResultSet] = useState<RankedResult[]>([])
  const [selectedResult, setSelectedResult] = useState<RankedResult | null>(null)

  const mix = { entries }
  const atomCount = totalAtoms(mix)
  const mass = entries.reduce(
    (sum, entry) => sum + (elementsBySymbol.get(entry.symbol)?.atomicMassU ?? 0) * entry.count,
    0,
  )

  const evaluation = useMemo(
    () => (entries.length === 0 ? null : evaluateMix({ entries }, { conditions })),
    [entries, conditions],
  )
  const baselineEvaluation = useMemo(
    () =>
      baselineEntries && baselineEntries.length > 0
        ? evaluateMix({ entries: baselineEntries }, { conditions })
        : null,
    [baselineEntries, conditions],
  )
  const graph = useMemo(
    () => (evaluation ? buildSceneGraph(evaluation) : null),
    [evaluation],
  )
  const lattice = evaluation?.structure.lattice.value
  const canShowLattice =
    lattice !== undefined && lattice !== 'unknown' && lattice !== 'amorphous'

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const symbol = event.dataTransfer.getData('text/plain')
    if (symbol) {
      add(symbol)
      track('element_added', { symbol, via: 'drop' })
    }
  }

  return (
    <section className="mt-3 flex shrink-0 flex-col" aria-labelledby="workbench-heading">
      <div className="mb-2 flex items-center justify-between">
        <h2
          id="workbench-heading"
          className="text-xs font-semibold uppercase tracking-widest text-slate-500"
        >
          Workbench
        </h2>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={clear}
            className="text-[11px] text-slate-500 transition hover:text-slate-700"
          >
            Clear all
          </button>
        )}
      </div>

      <div
        data-testid="workbench-dropzone"
        onDragOver={(event) => {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
        }}
        onDrop={handleDrop}
        className="flex max-h-48 min-h-28 flex-col overflow-y-auto rounded-lg border border-dashed border-slate-300 bg-white p-3 xl:max-h-[24vh]"
      >
        {entries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 py-3 text-center">
            <p className="text-xs text-slate-500">Drag elements here</p>
            <p className="text-[11px] text-slate-500">
              or focus a tile, press Space, then Enter
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {entries.map((entry) => {
                const element = elementsBySymbol.get(entry.symbol)
                return (
                  <span
                    key={entry.symbol}
                    data-testid={`chip-${entry.symbol}`}
                    title={
                      element
                        ? `${element.name} (${entry.symbol}) · ${element.atomicMassU} u`
                        : entry.symbol
                    }
                    aria-label={
                      element
                        ? `${element.name}, ${entry.symbol}, ${element.atomicMassU} atomic mass units, ${entry.count} in the mix`
                        : entry.symbol
                    }
                    onMouseEnter={() => setHoveredSymbol(entry.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    onFocus={() => setHoveredSymbol(entry.symbol)}
                    onBlur={() => setHoveredSymbol(null)}
                    tabIndex={0}
                    className="flex items-center gap-1 rounded-full border border-slate-300 bg-slate-200 py-1 pl-2.5 pr-1.5 text-xs text-slate-800"
                  >
                    <span className="w-6 text-left font-semibold">{entry.symbol}</span>
                    <span className="w-7 text-right tabular-nums text-slate-500">
                      ×{entry.count}
                    </span>
                  <span className="ml-0.5 flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Remove one ${entry.symbol}`}
                      onClick={() => decrement(entry.symbol)}
                      className="flex h-4 w-4 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label={`Add one ${entry.symbol}`}
                      onClick={() => increment(entry.symbol)}
                      className="flex h-4 w-4 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove all ${entry.symbol}`}
                      onClick={() => remove(entry.symbol)}
                      className="flex h-4 w-4 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-rose-600"
                    >
                      ×
                    </button>
                  </span>
                </span>
                )
              })}
            </div>

            {hoveredSymbol && (
              <p
                role="tooltip"
                className="mt-2 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-700"
              >
                {(() => {
                  const element = elementsBySymbol.get(hoveredSymbol)
                  return element
                    ? `${element.name} (${element.symbol}) · atomic mass ${element.atomicMassU} u`
                    : hoveredSymbol
                })()}
              </p>
            )}

            <p className="mt-auto break-words pt-3 text-[11px] text-slate-500">
              {formatMix(mix)} · {atomCount} atoms · {distinctElements(mix)} elements · ~
              {mass.toFixed(2)} u
            </p>
          </>
        )}
      </div>

      {graph && evaluation && (
        <div className="mt-3">
          <ExperimentConfig value={conditions} onChange={setConditions} />

          <div role="group" aria-label="Preview mode" className="mb-1 mt-2 flex flex-wrap gap-1">
            {(
              [
                ['structure', 'Molecular'],
                ['lattice', 'Lattice'],
                ['formation', 'Formation'],
                ['progress', 'Progress'],
                ['factors', 'Factors'],
                ['verdict', 'Verdict'],
                ['diff', 'Diff'],
                ['compare', 'Compare'],
                ['export', 'Export'],
                ['history', 'History'],
                ['states', 'States'],
                ['browser', 'Browser'],
                ['collections', 'Collections'],
                ['report', 'Report'],
                ['shield', 'Shield'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={previewMode === mode}
                disabled={mode === 'lattice' && !canShowLattice}
                onClick={() => {
                  setPreviewMode(mode)
                  track('preview_mode_changed', { mode })
                }}
                className={`rounded-full border px-2 py-0.5 text-[11px] transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  previewMode === mode
                    ? 'border-sky-400 bg-sky-50 text-sky-700'
                    : 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {previewMode === 'lattice' && canShowLattice ? (
            <LatticePreview lattice={lattice} symbols={entries.map((entry) => entry.symbol)} />
          ) : previewMode === 'formation' ? (
            <FormationPlayer
              graph={graph}
              enthalpyKjMol={evaluation.thermodynamics.metrics.enthalpyKjMol.value}
            />
          ) : previewMode === 'progress' ? (
            <ReactionProgress evaluation={evaluation} />
          ) : previewMode === 'factors' ? (
            <FactorDashboard evaluation={evaluation} />
          ) : previewMode === 'verdict' ? (
            <VerdictPanel evaluation={evaluation} />
          ) : previewMode === 'diff' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBaselineEntries(entries.map((entry) => ({ ...entry })))}
                  className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
                >
                  Set baseline
                </button>
                <span className="text-[11px] text-slate-500">
                  {baselineEntries
                    ? `baseline: ${formatMix({ entries: baselineEntries })}`
                    : 'no baseline yet - set one, then change the mix'}
                </span>
              </div>
              {baselineEvaluation ? (
                <DiffPlayer before={baselineEvaluation} after={evaluation} />
              ) : (
                <p className="text-[11px] text-slate-500">
                  Add elements, set a baseline, then change the mix to see what changed.
                </p>
              )}
            </div>
          ) : previewMode === 'compare' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPins((current) => addPin(current, evaluation))}
                  disabled={pins.length >= MAX_COMPARE}
                  className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400 disabled:opacity-40"
                >
                  Pin current result
                </button>
                <span className="text-[11px] text-slate-500">
                  {pins.length}/{MAX_COMPARE} pinned · pin 2-4 mixes, then compare
                </span>
              </div>
              <CompareTray
                pins={pins}
                onRemove={(runId) => setPins((current) => removePin(current, runId))}
                onMove={(runId, direction) => setPins((current) => movePin(current, runId, direction))}
              />
            </div>
          ) : previewMode === 'export' ? (
            <div className="space-y-2">
              <StructurePreview
                graph={graph}
                title={`${formatMix(mix)} structure`}
                warnings={evaluation.warnings}
              />
              <ExportPanel
                evaluation={evaluation}
                onRestore={(manifest) => {
                  setEntries(manifest.inputs.entries)
                  setConditions(manifest.conditions)
                }}
              />
            </div>
          ) : previewMode === 'history' ? (
            <HistoryPanel
              evaluation={evaluation}
              onRestore={(manifest) => {
                setEntries(manifest.inputs.entries)
                setConditions(manifest.conditions)
              }}
            />
          ) : previewMode === 'states' ? (
            <MatterStatePanel
              evaluation={evaluation}
              onApplyConditions={(patch) =>
                setConditions((current) => ({ ...current, ...patch }))
              }
            />
          ) : previewMode === 'browser' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const set = buildResultSet({
                      pool: entries.map((entry) => entry.symbol),
                      count: 50,
                      seed: 42,
                      options: { conditions },
                    })
                    setResultSet(set)
                    setSelectedResult(set[0] ?? null)
                  }}
                  className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
                >
                  Generate 50 results
                </button>
                <span className="text-[11px] text-slate-500">
                  {resultSet.length} results · ranked with EF-25
                </span>
              </div>

              <ResultBrowser
                results={resultSet}
                selectedCanonical={selectedResult?.canonical ?? null}
                onSelect={setSelectedResult}
              />

              {selectedResult && (
                <StructurePreview
                  graph={buildSceneGraph(selectedResult.evaluation)}
                  title={`#${selectedResult.rank} ${selectedResult.formula}`}
                  warnings={selectedResult.evaluation.warnings}
                />
              )}
            </div>
          ) : previewMode === 'collections' ? (
            <CollectionPanel
              manifest={evaluation.manifest}
              label={evaluation.formula}
              onRestore={(manifest) => {
                setEntries(manifest.inputs.entries)
                setConditions(manifest.conditions)
              }}
            />
          ) : previewMode === 'report' ? (
            <div className="space-y-2">
              <StructurePreview
                graph={graph}
                title={`${formatMix(mix)} structure`}
                warnings={evaluation.warnings}
              />
              <ReportPanel
                evaluation={evaluation}
                results={
                  resultSet.length > 0
                    ? resultSet.map((result) => result.evaluation)
                    : undefined
                }
              />
            </div>
          ) : previewMode === 'shield' ? (
            <ShieldCheck />
          ) : (
            <StructurePreview
              graph={graph}
              title={`${formatMix(mix)} structure`}
              warnings={evaluation.warnings}
            />
          )}

          <div className="mt-1">
            <WarningBadges warnings={evaluation.warnings} />
          </div>
          {evaluation.warnings.length > 0 && (
            <details className="mt-1">
              <summary className="cursor-pointer text-[11px] text-slate-500 hover:text-slate-700">
                Warning details
              </summary>
              <div className="mt-1">
                <WarningPanel warnings={evaluation.warnings} />
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  )
}
