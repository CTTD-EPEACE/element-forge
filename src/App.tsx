import { useEffect, useState } from 'react'
import DonateDialog from './components/DonateDialog'
import ElementDetailCard from './components/ElementDetailCard'
import Footer from './components/Footer'
import PeriodicTable from './components/PeriodicTable'
import ResearchNotice from './components/ResearchNotice'
import Workbench from './components/Workbench'
import type { Element } from './data/element'
import { elementsBySymbol } from './data/elements'
import { track } from './lib/analytics'
import { docsUrl } from './lib/urls'
import ScenePreview from './scene/ScenePreview'
import { useWorkbench } from './store/workbench'

export default function App() {
  const [selected, setSelected] = useState<Element | null>(
    () => elementsBySymbol.get('Fe') ?? null,
  )
  const [donateOpen, setDonateOpen] = useState(false)
  const addToWorkbench = useWorkbench((state) => state.add)

  useEffect(() => {
    track('app_opened', { path: window.location.pathname })
  }, [])

  function addElement(symbol: string) {
    addToWorkbench(symbol)
    track('element_added', { symbol })
  }

  return (
    <div className="flex min-h-dvh flex-col bg-slate-100 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-1 focus:text-sm focus:text-slate-900"
      >
        Skip to main content
      </a>
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-3 sm:px-5">
        <div className="flex items-baseline gap-3">
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">Element Forge</h1>
          <span className="hidden text-xs text-slate-500 sm:inline">
            periodic combinations explorer
          </span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={docsUrl()}
            className="rounded-full border border-sky-300 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700 transition hover:border-sky-400 hover:bg-sky-100"
          >
            Docs
          </a>
          <button
            type="button"
            onClick={() => {
              setDonateOpen(true)
              track('donate_opened')
            }}
            className="rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700 transition hover:border-rose-400 hover:bg-rose-100"
          >
            ♥ Donate
          </button>
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs text-amber-700">
            v1.0.1 - research preview
          </span>
        </div>
      </header>

      <ResearchNotice />

      <main id="main-content" className="flex flex-1 flex-col gap-3 p-3 xl:flex-row xl:items-start">
        <section
          className="flex min-w-0 flex-col xl:flex-1"
          aria-labelledby="table-heading"
        >
          <h2
            id="table-heading"
            className="mb-2 shrink-0 text-xs font-semibold uppercase tracking-widest text-slate-500"
          >
            Periodic table
          </h2>
          <PeriodicTable
            onSelect={setSelected}
            onAdd={(element) => addElement(element.symbol)}
            selectedSymbol={selected?.symbol}
          />
          <Workbench />
        </section>

        <aside className="flex w-full shrink-0 flex-col gap-3 xl:w-80">
          <div>
            <ElementDetailCard element={selected} onAdd={addElement} />
          </div>
          <div className="h-36 shrink-0 overflow-hidden rounded-lg border border-slate-300 sm:h-44 xl:h-52">
            <ScenePreview element={selected} />
          </div>
        </aside>
      </main>

      <Footer />
      <DonateDialog open={donateOpen} onClose={() => setDonateOpen(false)} />
    </div>
  )
}
