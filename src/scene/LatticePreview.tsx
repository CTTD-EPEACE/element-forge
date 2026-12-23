import { Canvas } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import type { Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { LatticeType } from '../engine/types'
import { buildLattice, LATTICE_LABELS, LATTICE_VIEW_LABELS, type LatticeView } from './lattice'
import LatticeScene from './LatticeScene'
import { SCENE_GL } from './canvasOptions'
import { colorForElement, PALETTE_IDS, PALETTE_LABELS, type PaletteId } from './palettes'
import { supportsWebGL } from './webgl'

interface LatticePreviewProps {
  lattice: LatticeType
  /** Element symbols in the mix, used for the sublattice colours. */
  symbols: string[]
  title?: string
  className?: string
}

/** Unit-cell viewer for metals, alloys and salts (EF-28). */
export default function LatticePreview({
  lattice,
  symbols,
  title = 'Lattice preview',
  className = '',
}: LatticePreviewProps) {
  const [palette, setPalette] = useState<PaletteId>('cpk')
  const [view, setView] = useState<LatticeView>('iso')
  const [showCell, setShowCell] = useState(true)
  const webgl = useMemo(() => supportsWebGL(), [])

  const cell = useMemo(() => buildLattice(lattice), [lattice])
  const elements = useMemo(
    () => symbols.flatMap((symbol) => {
      const element = elementsBySymbol.get(symbol)
      return element ? [element] : []
    }),
    [symbols],
  )
  const colors = useMemo(() => {
    const elementColors = elements.map((element) => colorForElement(element, palette))
    return [
      elementColors[0] ?? '#94a3b8',
      elementColors[1] ?? elementColors[0] ?? '#64748b',
      elementColors[2] ?? elementColors[0] ?? '#475569',
    ]
  }, [elements, palette])

  const empty = cell.atoms.length === 0
  const counts = [0, 1, 2].map(
    (sublattice) => cell.atoms.filter((atom) => atom.sublattice === sublattice).length,
  )

  return (
    <div className={`rounded-lg border border-slate-300 bg-white p-2 ${className}`}>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          {title}
        </h3>
        <span className="text-[11px] text-slate-500">{LATTICE_LABELS[lattice]}</span>
      </div>

      <div className="h-60 overflow-hidden rounded-md bg-slate-950/60">
        {empty ? (
          <p className="flex h-full items-center justify-center px-4 text-center text-[11px] text-slate-400">
            No unit cell for this lattice type.
          </p>
        ) : webgl ? (
          <Canvas gl={SCENE_GL} camera={{ position: [2.6, 2, 2.6], fov: 45 }} dpr={[1, 2]}>
            <LatticeScene
              cell={cell}
              colors={colors}
              showCell={showCell}
              view={view}
              autoRotate={view === 'iso'}
            />
          </Canvas>
        ) : (
          <div
            role="img"
            aria-label="2D lattice summary"
            className="flex h-full flex-col justify-center gap-1 p-3 text-[11px] text-slate-400"
          >
            <p>WebGL unavailable - text preview</p>
            <p className="text-slate-300">{LATTICE_LABELS[lattice]}</p>
            <ul>
              {elements.map((element, index) => (
                <li key={element.symbol}>
                  {element.symbol}: {counts[index] ?? 0} sites
                </li>
              ))}
            </ul>
            <p>{showCell ? 'Cell wireframe on' : 'Cell wireframe off'} · {LATTICE_VIEW_LABELS[view]} view</p>
          </div>
        )}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-1">
        <div role="group" aria-label="Camera view" className="flex gap-1">
          {(Object.keys(LATTICE_VIEW_LABELS) as LatticeView[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={`rounded-full border px-2 py-0.5 text-[11px] transition ${
                view === id
                  ? 'border-sky-400 bg-sky-50 text-sky-700'
                  : 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-900'
              }`}
            >
              {LATTICE_VIEW_LABELS[id]}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-1 text-[11px] text-slate-500">
          <input
            type="checkbox"
            checked={showCell}
            onChange={(event) => setShowCell(event.target.checked)}
          />
          Unit cell
        </label>

        <div role="group" aria-label="Colour palette" className="ml-auto flex gap-1">
          {PALETTE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={palette === id}
              onClick={() => setPalette(id)}
              className={`rounded-full border px-2 py-0.5 text-[11px] transition ${
                palette === id
                  ? 'border-sky-400 bg-sky-50 text-sky-700'
                  : 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-900'
              }`}
            >
              {PALETTE_LABELS[id]}
            </button>
          ))}
        </div>
      </div>

      <ul aria-label="Lattice legend" className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
        {elements.map((element: Element, index) => (
          <li key={element.symbol} className="flex items-center gap-1 text-[11px] text-slate-700">
            <span
              aria-hidden
              className="h-2.5 w-2.5 rounded-full border border-slate-300"
              style={{ backgroundColor: colors[index] ?? colors[0] }}
            />
            <span className="font-semibold">{element.symbol}</span>
            <span className="text-slate-500">{counts[index] ?? 0} sites</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
