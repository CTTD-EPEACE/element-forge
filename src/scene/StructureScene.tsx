import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import type { EngineWarning } from '../engine/types'
import { warnedAtoms } from '../engine/warnings'
import AtomInstances from './AtomInstances'
import BondInstances from './BondInstances'
import type { SceneGraph } from './graph'
import { atomInstances, bondSegments } from './instancing'
import type { MetricLabel } from './labels'
import MetricLabels from './MetricLabels'
import type { PaletteId } from './palettes'
import PerformanceGuard from './PerformanceGuard'
import { clampQuality, qualityForAtomCount, QUALITY_PRESETS, type QualityLevel } from './quality'
import StatsMonitor from './StatsMonitor'
import WarningHalos from './WarningHalos'

export interface StructureSceneProps {
  graph: SceneGraph
  palette?: PaletteId
  autoRotate?: boolean
  controls?: boolean
  /** Metric labels to billboard over the atoms. */
  labels?: MetricLabel[]
  /** Warnings whose atoms get a yellow halo. */
  warnings?: EngineWarning[]
  /** Reports camera zoom (1 = default) so the UI can declutter labels. */
  onZoomChange?: (zoomLevel: number) => void
  /** Receives dev FPS / instance stats once per second (DOM monitor). */
  onStats?: (stats: {
    fps: number
    atoms: number
    bonds: number
    quality: QualityLevel
  }) => void
}

/** Throttled camera-distance watcher feeding the label declutter logic. */
function ZoomWatcher({ onChange }: { onChange: (zoomLevel: number) => void }) {
  const camera = useThree((state) => state.camera)
  const last = useRef(1)
  useFrame(() => {
    const distance = Math.max(camera.position.length(), 0.001)
    const level = Math.max(0, Math.min(2, 8 / distance))
    if (Math.abs(level - last.current) > 0.1) {
      last.current = level
      onChange(level)
    }
  })
  return null
}

/** The r3f content for one structure: lights, instanced atoms and bonds. */
export default function StructureScene({
  graph,
  palette = 'cpk',
  autoRotate = true,
  controls = true,
  labels = [],
  warnings = [],
  onZoomChange,
  onStats,
}: StructureSceneProps) {
  const [qualityOverride, setQualityOverride] = useState<QualityLevel | null>(null)
  const ceiling = qualityForAtomCount(graph.atoms.length)
  const quality = qualityOverride ? clampQuality(qualityOverride, ceiling) : ceiling
  const settings = QUALITY_PRESETS[quality]

  const shown = useMemo(
    () => ({
      atoms: graph.atoms.slice(0, settings.maxAtoms),
      bonds: graph.bonds.slice(0, settings.maxAtoms),
    }),
    [graph, settings.maxAtoms],
  )
  const atoms = useMemo(() => atomInstances(shown, palette), [shown, palette])
  const bonds = useMemo(() => bondSegments(shown), [shown])

  const shownIds = useMemo(() => new Set(shown.atoms.map((atom) => atom.id)), [shown])
  const shownLabels = useMemo(
    () => labels.filter((label) => shownIds.has(label.atomId)),
    [labels, shownIds],
  )

  const haloAtoms = useMemo(() => {
    const flagged = new Set(warnedAtoms(warnings))
    return shown.atoms
      .filter((atom) => flagged.has(atom.symbol))
      .map((atom) => ({ position: atom.position, radius: atom.radius }))
  }, [shown, warnings])

  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 6, 4]} intensity={1.4} />
      <directionalLight position={[-4, -2, -4]} intensity={0.4} />

      <AtomInstances
        atoms={atoms}
        segments={settings.sphereSegments}
        outline={settings.outline}
      />
      <BondInstances bonds={bonds} radialSegments={settings.bondRadialSegments} />
      <WarningHalos atoms={haloAtoms} />

      <MetricLabels labels={shownLabels} />
      {onZoomChange && <ZoomWatcher onChange={onZoomChange} />}
      <PerformanceGuard
        quality={quality}
        atomCount={graph.atoms.length}
        onQualityChange={setQualityOverride}
      />
      {onStats && (
        <StatsMonitor
          quality={quality}
          atoms={shown.atoms.length}
          bonds={shown.bonds.length}
          onStats={onStats}
        />
      )}

      {controls && (
        <OrbitControls enablePan={false} autoRotate={autoRotate} autoRotateSpeed={0.6} />
      )}
    </>
  )
}
