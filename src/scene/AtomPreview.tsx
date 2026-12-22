import { OrbitControls } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'

/**
 * Placeholder scene proving the 3D stack works.
 * Replaced by the real atom/bond renderer in M4.
 */
interface AtomPreviewProps {
  color?: string
}

export default function AtomPreview({ color = '#38bdf8' }: AtomPreviewProps) {
  const group = useRef<Group>(null)

  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.4
  })

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[4, 6, 4]} intensity={1.5} />

      <group ref={group}>
        <mesh>
          <sphereGeometry args={[1.1, 64, 64]} />
          <meshStandardMaterial color={color} roughness={0.25} metalness={0.1} />
        </mesh>

        <mesh rotation={[0.6, 0, 0.4]}>
          <torusGeometry args={[1.7, 0.03, 16, 100]} />
          <meshStandardMaterial
            color="#f472b6"
            emissive="#f472b6"
            emissiveIntensity={0.6}
          />
        </mesh>

        <mesh rotation={[-0.5, 0.8, 0]}>
          <torusGeometry args={[1.9, 0.03, 16, 100]} />
          <meshStandardMaterial
            color="#facc15"
            emissive="#facc15"
            emissiveIntensity={0.6}
          />
        </mesh>
      </group>

      <OrbitControls enablePan={false} autoRotate autoRotateSpeed={0.6} />
    </>
  )
}
