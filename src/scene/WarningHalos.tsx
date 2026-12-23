import { useLayoutEffect, useRef } from 'react'
import { Object3D } from 'three'
import type { InstancedMesh } from 'three'
import type { Vec3 } from './graph'

interface WarningHalosProps {
  atoms: { position: Vec3; radius: number }[]
  /** Ring colour (defaults to the warning yellow). */
  color?: string
}

/** Rings around atoms touched by a warning or a diff (EF-35 / EF-37). */
export default function WarningHalos({ atoms, color = '#facc15' }: WarningHalosProps) {
  const mesh = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const dummy = new Object3D()
    atoms.forEach((atom, index) => {
      dummy.position.set(...atom.position)
      dummy.rotation.set(Math.PI / 2, 0, 0)
      dummy.scale.setScalar(atom.radius * 1.35)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(index, dummy.matrix)
    })
    if (mesh.current) {
      mesh.current.instanceMatrix.needsUpdate = true
      mesh.current.computeBoundingSphere()
    }
  }, [atoms])

  if (atoms.length === 0) return null

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, atoms.length]} frustumCulled={false}>
      <torusGeometry args={[1, 0.05, 8, 32]} />
      <meshBasicMaterial color={color} transparent opacity={0.85} />
    </instancedMesh>
  )
}
