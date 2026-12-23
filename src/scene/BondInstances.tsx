import { useLayoutEffect, useRef } from 'react'
import { Color, Object3D, Quaternion } from 'three'
import type { InstancedMesh } from 'three'
import type { BondSegmentData } from './instancing'

interface BondInstancesProps {
  bonds: BondSegmentData[]
  /** Cylinder tessellation; lowered by the performance guards (EF-32). */
  radialSegments?: number
}

/** All bond (and dash) segments in one instanced cylinder mesh. */
export default function BondInstances({ bonds, radialSegments = 12 }: BondInstancesProps) {
  const mesh = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const dummy = new Object3D()
    const quaternion = new Quaternion()
    const color = new Color()

    bonds.forEach((bond, index) => {
      dummy.position.set(...bond.position)
      quaternion.set(...bond.quaternion)
      dummy.quaternion.copy(quaternion)
      dummy.scale.set(...bond.scale)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(index, dummy.matrix)
      mesh.current?.setColorAt(index, color.set(bond.color))
    })

    if (mesh.current) {
      mesh.current.instanceMatrix.needsUpdate = true
      if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
      mesh.current.computeBoundingSphere()
    }
  }, [bonds])

  if (bonds.length === 0) return null

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, bonds.length]} frustumCulled={false}>
      <cylinderGeometry args={[1, 1, 1, radialSegments, 1]} />
      <meshStandardMaterial vertexColors roughness={0.5} metalness={0.2} />
    </instancedMesh>
  )
}
