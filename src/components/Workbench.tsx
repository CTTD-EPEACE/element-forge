import type { DragEvent } from 'react'
import { elementsBySymbol } from '../data/elements'
import { distinctElements, formatMix, totalAtoms } from '../engine/mix'
import { useWorkbench } from '../store/workbench'

export default function Workbench() {
  const { entries, add, increment, decrement, remove, clear } = useWorkbench()

  const mix = { entries }
  const atomCount = totalAtoms(mix)
  const mass = entries.reduce(
    (sum, entry) => sum + (elementsBySymbol.get(entry.symbol)?.atomicMassU ?? 0) * entry.count,
    0,
  )

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const symbol = event.dataTransfer.getData('text/plain')
    if (symbol) add(symbol)
  }

  return (
    <section className="mt-3 flex shrink-0 flex-col" aria-labelledby="workbench-heading">
      <div className="mb-2 flex items-center justify-between">
        <h2
          id="workbench-heading"
          className="text-xs font-semibold uppercase tracking-widest text-slate-400"
        >
          Workbench
        </h2>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={clear}
            className="text-[11px] text-slate-500 transition hover:text-slate-300"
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
        className="flex max-h-[24vh] min-h-28 flex-col overflow-y-auto rounded-lg border border-dashed border-slate-700 bg-slate-900/40 p-3"
      >
        {entries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 py-3 text-center">
            <p className="text-xs text-slate-400">Drag elements here</p>
            <p className="text-[10px] text-slate-600">
              or focus a tile, press Space, then Enter
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {entries.map((entry) => (
                <span
                  key={entry.symbol}
                  className="flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-200"
                >
                  <span className="font-semibold">{entry.symbol}</span>
                  <span className="text-slate-400">×{entry.count}</span>
                  <button
                    type="button"
                    aria-label={`Remove one ${entry.symbol}`}
                    onClick={() => decrement(entry.symbol)}
                    className="rounded-full px-1 text-slate-400 hover:text-slate-100"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    aria-label={`Add one ${entry.symbol}`}
                    onClick={() => increment(entry.symbol)}
                    className="rounded-full px-1 text-slate-400 hover:text-slate-100"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove all ${entry.symbol}`}
                    onClick={() => remove(entry.symbol)}
                    className="rounded-full px-1 text-slate-500 hover:text-rose-300"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <p className="mt-auto pt-3 text-[11px] text-slate-400">
              {formatMix(mix)} · {atomCount} atoms · {distinctElements(mix)} elements · ~
              {mass.toFixed(2)} u
            </p>
          </>
        )}
      </div>
    </section>
  )
}
