import { Canvas } from '@react-three/fiber'
import AtomPreview from './scene/AtomPreview'

const placeholderElements = ['H', 'C', 'N', 'O', 'Na', 'Cl', 'Fe', 'Au']

export default function App() {
  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-lg font-semibold tracking-tight text-slate-50">
            Element Forge
          </h1>
          <span className="text-xs text-slate-400">
            periodic combinations explorer
          </span>
        </div>
        <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
          v0.0.0 · research preview
        </span>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[300px_1fr]">
        <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-r border-slate-800 p-4">
          <section>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
              Element palette
            </h2>
            <div className="grid grid-cols-4 gap-2">
              {placeholderElements.map((symbol) => (
                <button
                  key={symbol}
                  type="button"
                  className="rounded-md border border-slate-700 bg-slate-900 py-2 text-sm font-medium text-slate-200 transition hover:border-sky-500 hover:text-sky-300"
                >
                  {symbol}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              The full periodic table, drag &amp; drop and the unbounded
              combination engine arrive in M1–M2. See ROADMAP.md.
            </p>
          </section>

          <section className="rounded-md border border-dashed border-slate-700 p-4 text-center text-xs text-slate-500">
            Workbench (drop zone)
            <br />
            coming in M1
          </section>
        </aside>

        <section className="relative min-h-0">
          <Canvas camera={{ position: [0, 0, 6], fov: 45 }}>
            <AtomPreview />
          </Canvas>
          <div className="pointer-events-none absolute bottom-4 left-4 rounded-md border border-slate-700/70 bg-slate-950/70 px-3 py-2 text-xs text-slate-400 backdrop-blur">
            Stack smoke test: React · Three.js · react-three-fiber
          </div>
        </section>
      </main>
    </div>
  )
}
