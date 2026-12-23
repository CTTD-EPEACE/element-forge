import { useLayoutEffect, useMemo, useRef } from 'react'
import { Object3D, Quaternion } from 'three'
import type { InstancedMesh } from 'three'
import type { BondSegmentData } from './instancing'

interface BondInstancesProps {
  bonds: BondSegmentData[]
  /** Cylinder tessellation; lowered by the performance guards (EF-32). */
  radialSegments?: number
}

/**
 * All bond (and dash) segments, grouped by colour into instanced cylinder
 * meshes - one draw call per colour, no React component per bond.
 */
export default function BondInstances({ bonds, radialSegments = 12 }: BondInstancesProps) {
  const groups = useMemo(() => {
    const byColour = new Map<string, BondSegmentData[]>()
    for (const bond of bonds) {
      const list = byColour.get(bond.color) ?? []
      list.push(bond)
      byColour.set(bond.color, list)
    }
    return [...byColour.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [bonds])

  if (bonds.length === 0) return null

  return (
    <>
      {groups.map(([colour, list]) => (
        <BondGroup key={colour} bonds={list} colour={colour} radialSegments={radialSegments} />
      ))}
    </>
  )
}

function BondGroup({
  bonds,
  colour,
  radialSegments,
}: {
  bonds: BondSegmentData[]
  colour: string
  radialSegments: number
}) {
  const mesh = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const dummy = new Object3D()
    const quaternion = new Quaternion()
    bonds.forEach((bond, index) => {
      dummy.position.set(...bond.position)
      quaternion.set(...bond.quaternion)
      dummy.quaternion.copy(quaternion)
      dummy.scale.set(...bond.scale)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(index, dummy.matrix)
    })
    if (mesh.current) {
      mesh.current.instanceMatrix.needsUpdate = true
      mesh.current.computeBoundingSphere()
    }
  }, [bonds])

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, bonds.length]} frustumCulled={false}>
      <cylinderGeometry args={[1, 1, 1, radialSegments, 1]} />
      <meshStandardMaterial color={colour} roughness={0.5} metalness={0.2} />
    </instancedMesh>
  )
}
