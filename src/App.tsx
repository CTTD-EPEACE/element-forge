import { Canvas } from '@react-three/fiber'
import { useState } from 'react'
import ElementDetailCard from './components/ElementDetailCard'
import PeriodicTable from './components/PeriodicTable'
import Workbench from './components/Workbench'
import type { Element } from './data/element'
import { elementsBySymbol } from './data/elements'
import AtomPreview from './scene/AtomPreview'
import { useWorkbench } from './store/workbench'

export default function App() {
  const [selected, setSelected] = useState<Element | null>(
    () => elementsBySymbol.get('Fe') ?? null,
  )
  const addToWorkbench = useWorkbench((state) => state.add)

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
          <PeriodicTable
            onSelect={setSelected}
            onAdd={(element) => addToWorkbench(element.symbol)}
            selectedSymbol={selected?.symbol}
          />
          <Workbench />
        </section>

        <aside className="flex w-full shrink-0 flex-col gap-4 xl:w-80">
          <ElementDetailCard element={selected} onAdd={addToWorkbench} />
          <div className="h-56 overflow-hidden rounded-lg border border-slate-800 xl:h-64">
            <Canvas camera={{ position: [0, 0, 6], fov: 45 }}>
              <AtomPreview color={selected?.cpkColor ?? '#38bdf8'} />
            </Canvas>
          </div>
        </aside>
      </main>
    </div>
  )
}
