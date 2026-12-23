import { Canvas } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import type { SceneGraph } from './graph'
import {
  buildMetricLabels,
  filterLabels,
  LABEL_GROUPS,
  LABEL_GROUP_LABELS,
  type LabelGroup,
} from './labels'
import { forceLayout } from './layout'
import MetricLabelList from './MetricLabelList'
import { colorForElement, type PaletteId } from './palettes'
import SceneLegend from './SceneLegend'
import StructureScene from './StructureScene'
import { supportsWebGL } from './webgl'

interface StructurePreviewProps {
  graph: SceneGraph
  title?: string
  className?: string
}

/** 3D structure preview with a DOM fallback when WebGL is unavailable. */
export default function StructurePreview({
  graph,
  title = 'Structure preview',
  className = '',
}: StructurePreviewProps) {
  const [palette, setPalette] = useState<PaletteId>('cpk')
  const [groups, setGroups] = useState<LabelGroup[]>([...LABEL_GROUPS])
  const [zoomLevel, setZoomLevel] = useState(1)
  const webgl = useMemo(() => supportsWebGL(), [])
  const laidOut = useMemo(() => forceLayout(graph, { seed: 1 }), [graph])
  const labels = useMemo(() => buildMetricLabels(laidOut), [laidOut])
  const visibleLabels = useMemo(
    () => filterLabels(labels, { groups, zoomLevel }),
    [labels, groups, zoomLevel],
  )

  function toggleGroup(group: LabelGroup) {
    setGroups((current) =>
      current.includes(group) ? current.filter((item) => item !== group) : [...current, group],
    )
  }

  return (
    <div className={`rounded-lg border border-slate-800 bg-slate-900/40 p-2 ${className}`}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
          {title}
        </h3>
        <span className="text-[10px] text-slate-500">
          {graph.atoms.length} atoms · {graph.bonds.length} bonds
        </span>
      </div>

      <div className="h-44 overflow-hidden rounded-md bg-slate-950/60">
        {webgl ? (
          <Canvas camera={{ position: [0, 2, 8], fov: 45 }} dpr={[1, 2]}>
            <StructureScene
              graph={laidOut}
              palette={palette}
              labels={visibleLabels}
              onZoomChange={setZoomLevel}
            />
          </Canvas>
        ) : (
          <StructureFallback graph={laidOut} palette={palette} />
        )}
      </div>

      <SceneLegend graph={laidOut} palette={palette} onPaletteChange={setPalette} />

      <div role="group" aria-label="Label groups" className="mt-1 flex gap-1">
        {LABEL_GROUPS.map((group) => (
          <button
            key={group}
            type="button"
            aria-pressed={groups.includes(group)}
            onClick={() => toggleGroup(group)}
            className={`rounded-full border px-2 py-0.5 text-[10px] transition ${
              groups.includes(group)
                ? 'border-sky-500/50 bg-sky-500/10 text-sky-300'
                : 'border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200'
            }`}
          >
            {LABEL_GROUP_LABELS[group]}
          </button>
        ))}
      </div>

      <MetricLabelList labels={visibleLabels} />
    </div>
  )
}

/** Accessible text version of the scene, used without WebGL. */
function StructureFallback({ graph, palette }: { graph: SceneGraph; palette: PaletteId }) {
  const atoms = new Map<string, { count: number; color: string }>()
  for (const atom of graph.atoms) {
    const current = atoms.get(atom.symbol) ?? {
      count: 0,
      color: colorForElement(atom.element, palette),
    }
    atoms.set(atom.symbol, { ...current, count: current.count + 1 })
  }

  return (
    <div
      role="img"
      aria-label="2D structure summary"
      className="flex h-full flex-col justify-center gap-1 overflow-y-auto p-3 text-[11px]"
    >
      <p className="text-slate-400">WebGL unavailable - text preview</p>
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        {[...atoms.entries()].map(([symbol, { count, color }]) => (
          <li key={symbol} className="flex items-center gap-1 text-slate-300">
            <span
              aria-hidden
              className="h-2.5 w-2.5 rounded-full border border-slate-700"
              style={{ backgroundColor: color }}
            />
            {symbol} ×{count}
          </li>
        ))}
      </ul>
      <ul className="text-slate-500">
        {graph.bonds.slice(0, 6).map((bond) => (
          <li key={bond.id}>
            {bond.from.split('-')[0]}–{bond.to.split('-')[0]} · order {bond.order}
            {bond.dashed ? ' · dashed' : ''}
          </li>
        ))}
        {graph.bonds.length > 6 && <li>… {graph.bonds.length - 6} more bonds</li>}
      </ul>
    </div>
  )
}
