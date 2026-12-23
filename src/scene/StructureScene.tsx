import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import AtomInstances from './AtomInstances'
import BondInstances from './BondInstances'
import type { SceneGraph } from './graph'
import { atomInstances, bondSegments } from './instancing'
import type { MetricLabel } from './labels'
import MetricLabels from './MetricLabels'
import type { PaletteId } from './palettes'

export interface StructureSceneProps {
  graph: SceneGraph
  palette?: PaletteId
  /** Lower tessellation for small previews. */
  lod?: 'high' | 'low'
  autoRotate?: boolean
  controls?: boolean
  /** Metric labels to billboard over the atoms. */
  labels?: MetricLabel[]
  /** Reports camera zoom (1 = default) so the UI can declutter labels. */
  onZoomChange?: (zoomLevel: number) => void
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
  lod = 'high',
  autoRotate = true,
  controls = true,
  labels = [],
  onZoomChange,
}: StructureSceneProps) {
  const atoms = useMemo(() => atomInstances(graph, palette), [graph, palette])
  const bonds = useMemo(() => bondSegments(graph), [graph])

  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 6, 4]} intensity={1.4} />
      <directionalLight position={[-4, -2, -4]} intensity={0.4} />

      <AtomInstances atoms={atoms} segments={lod === 'low' ? 12 : 24} outline={lod === 'high'} />
      <BondInstances bonds={bonds} radialSegments={lod === 'low' ? 8 : 12} />

      <MetricLabels labels={labels} />
      {onZoomChange && <ZoomWatcher onChange={onZoomChange} />}

      {controls && (
        <OrbitControls enablePan={false} autoRotate={autoRotate} autoRotateSpeed={0.6} />
      )}
    </>
  )
}
