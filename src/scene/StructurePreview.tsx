import { Canvas } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import type { EngineWarning } from '../engine/types'
import { warnedAtoms } from '../engine/warnings'
import type { SceneGraph } from './graph'
import { SCENE_GL } from './canvasOptions'
import {
  buildMetricLabels,
  filterLabels,
  LABEL_GROUPS,
  LABEL_GROUP_LABELS,
  type LabelGroup,
} from './labels'
import { forceLayout } from './layout'
import MetricLabelList from './MetricLabelList'
import MoleculeSvg from './MoleculeSvg'
import type { PaletteId } from './palettes'
import type { QualityLevel } from './quality'
import SceneLegend from './SceneLegend'
import StructureScene from './StructureScene'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'
import { supportsWebGL } from './webgl'

interface StructurePreviewProps {
  graph: SceneGraph
  title?: string
  className?: string
  /** Warnings whose atoms are highlighted (3D halo / SVG ring). */
  warnings?: EngineWarning[]
}

/**
 * 3D structure preview. Falls back to the 2D SVG view when WebGL is
 * unavailable or the user asked for reduced motion.
 */
export default function StructurePreview({
  graph,
  title = 'Structure preview',
  className = '',
  warnings = [],
}: StructurePreviewProps) {
  const [palette, setPalette] = useState<PaletteId>('cpk')
  const [groups, setGroups] = useState<LabelGroup[]>([...LABEL_GROUPS])
  const [zoomLevel, setZoomLevel] = useState(1)
  const [stats, setStats] = useState<{
    fps: number
    atoms: number
    bonds: number
    quality: QualityLevel
  } | null>(null)
  const webgl = useMemo(() => supportsWebGL(), [])
  const reducedMotion = usePrefersReducedMotion()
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
    <div className={`rounded-lg border border-slate-300 bg-white p-2 ${className}`}>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          {title}
        </h3>
        <span className="text-[11px] text-slate-500">
          {graph.atoms.length} atoms · {graph.bonds.length} bonds
        </span>
      </div>

      <div
        data-capture="structure"
        className="h-60 overflow-hidden rounded-md bg-slate-950/60"
      >
        {webgl && !reducedMotion ? (
          <Canvas gl={SCENE_GL} camera={{ position: [0, 2, 8], fov: 45 }} dpr={[1, 2]}>
            <StructureScene
              graph={laidOut}
              palette={palette}
              labels={visibleLabels}
              warnings={warnings}
              onZoomChange={setZoomLevel}
              onStats={setStats}
            />
          </Canvas>
        ) : (
          <MoleculeSvg
            graph={laidOut}
            palette={palette}
            title={`${title} diagram`}
            warnedAtoms={warnedAtoms(warnings)}
          />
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
            className={`rounded-full border px-2 py-0.5 text-[11px] transition ${
              groups.includes(group)
                ? 'border-sky-400 bg-sky-50 text-sky-700'
                : 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-900'
            }`}
          >
            {LABEL_GROUP_LABELS[group]}
          </button>
        ))}
      </div>

      <MetricLabelList labels={visibleLabels} />

      {import.meta.env.DEV && stats && (
        <p className="mt-1 font-mono text-[11px] text-slate-500">
          {stats.fps} fps · {stats.atoms} atoms · {stats.bonds} bonds · {stats.quality}
        </p>
      )}
    </div>
  )
}
