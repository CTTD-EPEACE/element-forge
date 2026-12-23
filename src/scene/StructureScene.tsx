import { OrbitControls } from '@react-three/drei'
import { useMemo } from 'react'
import AtomInstances from './AtomInstances'
import BondInstances from './BondInstances'
import type { SceneGraph } from './graph'
import { atomInstances, bondSegments } from './instancing'
import type { PaletteId } from './palettes'

export interface StructureSceneProps {
  graph: SceneGraph
  palette?: PaletteId
  /** Lower tessellation for small previews. */
  lod?: 'high' | 'low'
  autoRotate?: boolean
  controls?: boolean
}

/** The r3f content for one structure: lights, instanced atoms and bonds. */
export default function StructureScene({
  graph,
  palette = 'cpk',
  lod = 'high',
  autoRotate = true,
  controls = true,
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

      {controls && (
        <OrbitControls enablePan={false} autoRotate={autoRotate} autoRotateSpeed={0.6} />
      )}
    </>
  )
}
