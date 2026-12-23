import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import AtomInstances from './AtomInstances'
import type { Vec3 } from './graph'
import type { LatticeCell, LatticeView } from './lattice'

const VIEW_POSITIONS: Record<LatticeView, Vec3> = {
  front: [0, 0, 4],
  top: [0, 4, 0.001],
  iso: [2.6, 2, 2.6],
}

function CameraRig({ view }: { view: LatticeView }) {
  const camera = useThree((state) => state.camera)
  useEffect(() => {
    camera.position.set(...VIEW_POSITIONS[view])
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }, [camera, view])
  return null
}

function CellWireframe({ edges }: { edges: [Vec3, Vec3][] }) {
  const positions = useMemo(
    () => new Float32Array(edges.flatMap(([a, b]) => [...a, ...b])),
    [edges],
  )
  if (edges.length === 0) return null
  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#64748b" transparent opacity={0.6} />
    </lineSegments>
  )
}

interface LatticeSceneProps {
  cell: LatticeCell
  /** Colour per sublattice (0, 1, 2). */
  colors: string[]
  radius?: number
  showCell?: boolean
  view?: LatticeView
  autoRotate?: boolean
}

/** The r3f content for one unit cell: instanced atoms, wireframe and camera. */
export default function LatticeScene({
  cell,
  colors,
  radius = 0.28,
  showCell = true,
  view = 'iso',
  autoRotate = true,
}: LatticeSceneProps) {
  const atoms = useMemo(
    () =>
      cell.atoms.map((atom) => ({
        position: atom.position,
        scale: radius,
        color: colors[atom.sublattice] ?? colors[0] ?? '#94a3b8',
      })),
    [cell, colors, radius],
  )

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 6, 4]} intensity={1.3} />
      <directionalLight position={[-4, -2, -4]} intensity={0.4} />

      <AtomInstances atoms={atoms} segments={24} outline />
      {showCell && <CellWireframe edges={cell.edges} />}

      <CameraRig view={view} />
      <OrbitControls enablePan={false} autoRotate={autoRotate} autoRotateSpeed={0.5} />
    </>
  )
}
