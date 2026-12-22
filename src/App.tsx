import { Canvas } from '@react-three/fiber'
import { useState } from 'react'
import PeriodicTable from './components/PeriodicTable'
import {
  ELEMENT_CATEGORY_COLORS,
  ELEMENT_CATEGORY_LABELS,
} from './components/elementCategories'
import type { Element } from './data/element'
import { elementsBySymbol } from './data/elements'
import AtomPreview from './scene/AtomPreview'

function formatOxidationState(value: number): string {
  return value > 0 ? `+${value}` : `${value}`
}

export default function App() {
  const [selected, setSelected] = useState<Element | null>(
    () => elementsBySymbol.get('Fe') ?? null,
  )

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-lg font-semibold tracking-tight text-slate-50">Element Forge</h1>
          <span className="text-xs text-slate-400">periodic combinations explorer</span>
        </div>
        <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
          v0.0.0 · research preview
        </span>
      </header>

      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 xl:flex-row xl:overflow-hidden">
        <section className="min-w-0 flex-1 xl:overflow-y-auto" aria-labelledby="table-heading">
          <h2
            id="table-heading"
            className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400"
          >
            Periodic table
          </h2>
          <PeriodicTable onSelect={setSelected} selectedSymbol={selected?.symbol} />
        </section>

        <aside className="flex w-full shrink-0 flex-col gap-4 xl:w-80">
          <section
            className="rounded-lg border border-slate-800 bg-slate-900/60 p-4"
            aria-live="polite"
          >
            {selected ? (
              <>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-semibold text-slate-50">{selected.symbol}</span>
                  <span className="text-sm text-slate-300">{selected.name}</span>
                  <span className="ml-auto text-xs text-slate-500">Z={selected.atomicNumber}</span>
                </div>
                <div
                  className="mt-1 text-xs"
                  style={{ color: ELEMENT_CATEGORY_COLORS[selected.category] }}
                >
                  {ELEMENT_CATEGORY_LABELS[selected.category]}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                  <dt className="text-slate-500">Mass</dt>
                  <dd className="text-right text-slate-300">{selected.atomicMassU} u</dd>
                  <dt className="text-slate-500">Phase (STP)</dt>
                  <dd className="text-right capitalize text-slate-300">{selected.phaseAtStp}</dd>
                  <dt className="text-slate-500">Electronegativity</dt>
                  <dd className="text-right text-slate-300">
                    {selected.electronegativityPauling ?? 'unknown'}
                  </dd>
                  <dt className="text-slate-500">Oxidation states</dt>
                  <dd className="text-right text-slate-300">
                    {selected.oxidationStates
                      .map((state) => formatOxidationState(state.value))
                      .join(', ')}
                  </dd>
                </dl>
              </>
            ) : (
              <p className="text-sm text-slate-400">Select an element to inspect it.</p>
            )}
          </section>

          <div className="h-64 overflow-hidden rounded-lg border border-slate-800 xl:h-72">
            <Canvas camera={{ position: [0, 0, 6], fov: 45 }}>
              <AtomPreview color={selected?.cpkColor ?? '#38bdf8'} />
            </Canvas>
          </div>
        </aside>
      </main>
    </div>
  )
}
