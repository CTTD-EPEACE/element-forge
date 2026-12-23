import { useState } from 'react'
import type { EngineEvaluation } from '../engine/evaluate'
import { downloadText } from '../engine/export'
import {
  addHistoryEntry,
  clearHistory,
  createHistoryEntry,
  exportHistory,
  loadHistory,
  saveHistory,
  type HistoryEntry,
} from '../engine/history'
import type { RunManifest } from '../engine/manifest'

interface HistoryPanelProps {
  evaluation: EngineEvaluation
  onRestore: (manifest: RunManifest) => void
}

/** Recorded runs, persisted in localStorage, with restore / clear / export (EF-44). */
export default function HistoryPanel({ evaluation, onRestore }: HistoryPanelProps) {
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory())
  const [message, setMessage] = useState('')

  function record() {
    const next = addHistoryEntry(history, createHistoryEntry(evaluation))
    setHistory(saveHistory(next))
    setMessage(`Recorded ${evaluation.formula} (#${evaluation.runId}).`)
  }

  function clearAll() {
    clearHistory()
    setHistory([])
    setMessage('History cleared.')
  }

  function exportAll() {
    downloadText('element-forge-history.json', exportHistory(history), 'application/json')
    setMessage(`Exported ${history.length} run${history.length === 1 ? '' : 's'}.`)
  }

  return (
    <section
      aria-label="Session history"
      className="rounded-lg border border-slate-800 bg-slate-900/40 p-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
          History ({history.length})
        </h3>
        <div role="group" aria-label="History actions" className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={record}
            className="rounded-full border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-slate-500"
          >
            Record run
          </button>
          <button
            type="button"
            onClick={exportAll}
            disabled={history.length === 0}
            className="rounded-full border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-slate-500 disabled:opacity-40"
          >
            Export all
          </button>
          <button
            type="button"
            onClick={clearAll}
            disabled={history.length === 0}
            className="rounded-full border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-slate-500 disabled:opacity-40"
          >
            Clear all
          </button>
        </div>
      </div>

      {history.length === 0 ? (
        <p className="mt-1 text-[11px] text-slate-500">
          No runs recorded yet. Record the current run to keep it after a reload.
        </p>
      ) : (
        <ol aria-label="Recorded runs" className="mt-1 max-h-48 space-y-1 overflow-y-auto">
          {history.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center gap-2 rounded border border-slate-800 bg-slate-950/40 px-1.5 py-1"
            >
              {entry.thumbnail && (
                <img src={entry.thumbnail} alt="" className="h-8 w-8 shrink-0 rounded" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] text-slate-200">{entry.summary}</p>
                <p className="text-[11px] text-slate-500">
                  #{entry.runId} · {entry.timestamp.replace('T', ' ').slice(0, 19)}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Restore ${entry.summary}`}
                onClick={() => {
                  onRestore(entry.manifest)
                  setMessage(`Restored #${entry.runId}.`)
                }}
                className="rounded-full border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-slate-500"
              >
                Restore
              </button>
            </li>
          ))}
        </ol>
      )}

      {message && (
        <p aria-live="polite" className="mt-1 text-[11px] text-slate-400">
          {message}
        </p>
      )}
    </section>
  )
}
