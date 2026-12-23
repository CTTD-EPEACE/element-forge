import { OrbitControls } from '@react-three/drei'
import { useMemo } from 'react'
import AtomInstances from './AtomInstances'
import BondInstances from './BondInstances'
import { formationFrame, frameGraph } from './formation'
import { fibonacciSphere, type SceneGraph } from './graph'
import { atomInstances, bondSegments } from './instancing'
import type { PaletteId } from './palettes'

interface FormationSceneProps {
  graph: SceneGraph
  progress: number
  enthalpyKjMol?: number | null
  palette?: PaletteId
}

/** The animated r3f content: atoms fly in, bonds form, energy glows. */
export default function FormationScene({
  graph,
  progress,
  enthalpyKjMol = null,
  palette = 'cpk',
}: FormationSceneProps) {
  const frame = useMemo(
    () => formationFrame(graph, progress, { enthalpyKjMol }),
    [graph, progress, enthalpyKjMol],
  )
  const visible = useMemo(() => frameGraph(graph, frame), [graph, frame])
  const atoms = useMemo(() => atomInstances(visible, palette), [visible, palette])
  const bonds = useMemo(() => bondSegments(visible), [visible])

  const glow = frame.mood === 'exothermic' ? Math.max(0, (progress - 0.6) / 0.4) : 0
  const cool = frame.mood === 'endothermic' ? Math.max(0, (progress - 0.6) / 0.4) : 0

  const burst = useMemo(() => {
    if (glow <= 0) return []
    return Array.from({ length: 18 }, (_, index) => {
      const direction = fibonacciSphere(index, 18, 1)
      const reach = 0.5 + glow * 2.2
      return {
        position: [direction[0] * reach, direction[1] * reach, direction[2] * reach] as [
          number,
          number,
          number,
        ],
        scale: 0.06 * (1 - glow * 0.4),
        color: '#fb923c',
      }
    })
  }, [glow])

  return (
    <>
      <ambientLight intensity={0.4 - cool * 0.15} />
      <directionalLight position={[4, 6, 4]} intensity={1.3} />

      <AtomInstances atoms={atoms} segments={20} />
      <BondInstances bonds={bonds} />

      {glow > 0 && (
        <pointLight position={[0, 0, 0]} color="#fb923c" intensity={glow * 4} distance={8} />
      )}
      {cool > 0 && (
        <pointLight position={[0, 0, 0]} color="#60a5fa" intensity={cool * 3} distance={8} />
      )}
      {burst.length > 0 && <AtomInstances atoms={burst} outline={false} segments={8} />}

      <OrbitControls enablePan={false} autoRotate autoRotateSpeed={0.4} />
    </>
  )
}
