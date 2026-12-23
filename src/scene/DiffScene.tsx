import { Html, OrbitControls } from '@react-three/drei'
import { useMemo } from 'react'
import AtomInstances from './AtomInstances'
import BondInstances from './BondInstances'
import type { SceneGraph } from './graph'
import { atomInstances, bondSegments } from './instancing'
import WarningHalos from './WarningHalos'

const OFFSET = 3.2

function shifted(graph: SceneGraph, dx: number): SceneGraph {
  return {
    atoms: graph.atoms.map((atom) => ({
      ...atom,
      position: [atom.position[0] + dx, atom.position[1], atom.position[2]],
    })),
    bonds: graph.bonds,
  }
}

interface DiffSceneProps {
  before: SceneGraph
  after: SceneGraph
  /** Element symbols highlighted on both sides. */
  highlight?: string[]
  highlightColor?: string
  /** 0..1 animation progress. */
  progress?: number
  /** Sign of the energy change: 1 = more energy released, -1 = less. */
  energyDirection?: 1 | -1 | 0
}

/** Side-by-side before/after scene sharing one camera (EF-37). */
export default function DiffScene({
  before,
  after,
  highlight = [],
  highlightColor = '#facc15',
  progress = 1,
  energyDirection = 0,
}: DiffSceneProps) {
  const sides = useMemo(
    () => [shifted(before, -OFFSET), shifted(after, OFFSET)],
    [before, after],
  )
  const instances = useMemo(
    () => sides.map((side) => ({ atoms: atomInstances(side), bonds: bondSegments(side) })),
    [sides],
  )
  const halos = useMemo(
    () =>
      sides.map((side) =>
        side.atoms
          .filter((atom) => highlight.includes(atom.symbol))
          .map((atom) => ({ position: atom.position, radius: atom.radius })),
      ),
    [sides, highlight],
  )

  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 6, 4]} intensity={1.3} />

      {instances.map((item, index) => (
        <group key={index}>
          <AtomInstances atoms={item.atoms} segments={16} outline />
          <BondInstances bonds={item.bonds} />
          <WarningHalos atoms={halos[index]} color={highlightColor} />
          <Html position={[index === 0 ? -OFFSET : OFFSET, -2.2, 0]} center>
            <span className="rounded-full border border-slate-700 bg-slate-900/90 px-2 py-0.5 text-[10px] text-slate-300">
              {index === 0 ? 'Before' : 'After'}
            </span>
          </Html>
        </group>
      ))}

      {energyDirection !== 0 && (
        <pointLight
          position={[0, 0, 0]}
          color={energyDirection > 0 ? '#fb923c' : '#60a5fa'}
          intensity={Math.max(0.2, progress) * 3}
          distance={12}
        />
      )}

      <OrbitControls enablePan={false} autoRotate autoRotateSpeed={0.5} />
    </>
  )
}
