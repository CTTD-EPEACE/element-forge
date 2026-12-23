import { useMemo } from 'react'
import type { SceneGraph } from './graph'
import { colorForElement, PALETTE_IDS, PALETTE_LABELS, type PaletteId } from './palettes'

interface SceneLegendProps {
  graph: SceneGraph
  palette: PaletteId
  onPaletteChange?: (palette: PaletteId) => void
}

/** Element colour key for the 3D scene, plus the palette switcher. */
export default function SceneLegend({ graph, palette, onPaletteChange }: SceneLegendProps) {
  const unique = useMemo(() => {
    const seen = new Map<string, { symbol: string; name: string; color: string }>()
    for (const atom of graph.atoms) {
      if (!seen.has(atom.symbol)) {
        seen.set(atom.symbol, {
          symbol: atom.symbol,
          name: atom.element.name,
          color: colorForElement(atom.element, palette),
        })
      }
    }
    return [...seen.values()]
  }, [graph, palette])

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
      <ul aria-label="Scene legend" className="flex flex-wrap gap-x-3 gap-y-1">
        {unique.map((item) => (
          <li key={item.symbol} className="flex items-center gap-1 text-[11px] text-slate-700">
            <span
              aria-hidden
              className="h-2.5 w-2.5 rounded-full border border-slate-300"
              style={{ backgroundColor: item.color }}
            />
            <span className="font-semibold">{item.symbol}</span>
            <span className="text-slate-500">{item.name}</span>
          </li>
        ))}
      </ul>

      {onPaletteChange && (
        <div role="group" aria-label="Colour palette" className="ml-auto flex gap-1">
          {PALETTE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={palette === id}
              onClick={() => onPaletteChange(id)}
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
      )}
    </div>
  )
}
