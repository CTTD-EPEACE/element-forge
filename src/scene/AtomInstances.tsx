import { useLayoutEffect, useMemo, useRef } from 'react'
import { BackSide, Object3D } from 'three'
import type { InstancedMesh } from 'three'
import type { AtomInstanceData } from './instancing'

interface AtomInstancesProps {
  atoms: AtomInstanceData[]
  /** Sphere tessellation; lowered by the performance guards (EF-32). */
  segments?: number
  /** Draw a dark silhouette shell behind each sphere. */
  outline?: boolean
}

const OUTLINE_SCALE = 1.08

/**
 * Instanced atom spheres, grouped by colour so each group is one draw call
 * with a plain material colour (per-instance colours are avoided because the
 * instanced colour attribute is not reliably applied by every driver path).
 * There is deliberately no React component per atom.
 */
export default function AtomInstances({ atoms, segments = 24, outline = true }: AtomInstancesProps) {
  const groups = useMemo(() => {
    const byColour = new Map<string, AtomInstanceData[]>()
    for (const atom of atoms) {
      const list = byColour.get(atom.color) ?? []
      list.push(atom)
      byColour.set(atom.color, list)
    }
    return [...byColour.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [atoms])

  if (atoms.length === 0) return null

  return (
    <>
      {outline && <OutlineInstances atoms={atoms} segments={segments} />}
      {groups.map(([colour, list]) => (
        <AtomGroup key={colour} atoms={list} colour={colour} segments={segments} />
      ))}
    </>
  )
}

function AtomGroup({
  atoms,
  colour,
  segments,
}: {
  atoms: AtomInstanceData[]
  colour: string
  segments: number
}) {
  const mesh = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const dummy = new Object3D()
    atoms.forEach((atom, index) => {
      dummy.position.set(...atom.position)
      dummy.scale.setScalar(atom.scale)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(index, dummy.matrix)
    })
    if (mesh.current) {
      mesh.current.instanceMatrix.needsUpdate = true
      mesh.current.computeBoundingSphere()
    }
  }, [atoms])

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, atoms.length]} frustumCulled={false}>
      <sphereGeometry args={[1, segments, segments]} />
      <meshStandardMaterial color={colour} roughness={0.35} metalness={0.1} />
    </instancedMesh>
  )
}

function OutlineInstances({ atoms, segments }: { atoms: AtomInstanceData[]; segments: number }) {
  const mesh = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const dummy = new Object3D()
    atoms.forEach((atom, index) => {
      dummy.position.set(...atom.position)
      dummy.scale.setScalar(atom.scale * OUTLINE_SCALE)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(index, dummy.matrix)
    })
    if (mesh.current) {
      mesh.current.instanceMatrix.needsUpdate = true
      mesh.current.computeBoundingSphere()
    }
  }, [atoms])

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, atoms.length]} frustumCulled={false}>
      <sphereGeometry args={[1, Math.max(8, segments / 2), Math.max(8, segments / 2)]} />
      <meshBasicMaterial color="#0f172a" side={BackSide} />
    </instancedMesh>
  )
}
