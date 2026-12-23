import { useLayoutEffect, useRef } from 'react'
import { BackSide, Color, Object3D } from 'three'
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
 * All atoms of a structure in two instanced meshes (body + outline). There is
 * deliberately no React component per atom.
 */
export default function AtomInstances({
  atoms,
  segments = 24,
  outline = true,
}: AtomInstancesProps) {
  const body = useRef<InstancedMesh>(null)
  const silhouette = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const dummy = new Object3D()
    const color = new Color()

    atoms.forEach((atom, index) => {
      dummy.position.set(...atom.position)
      dummy.scale.setScalar(atom.scale)
      dummy.updateMatrix()
      body.current?.setMatrixAt(index, dummy.matrix)
      body.current?.setColorAt(index, color.set(atom.color))

      dummy.scale.setScalar(atom.scale * OUTLINE_SCALE)
      dummy.updateMatrix()
      silhouette.current?.setMatrixAt(index, dummy.matrix)
    })

    for (const mesh of [body.current, silhouette.current]) {
      if (!mesh) continue
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [atoms])

  if (atoms.length === 0) return null

  return (
    <>
      {outline && (
        <instancedMesh
          ref={silhouette}
          args={[undefined, undefined, atoms.length]}
          frustumCulled={false}
        >
          <sphereGeometry args={[1, Math.max(8, segments / 2), Math.max(8, segments / 2)]} />
          <meshBasicMaterial color="#0f172a" side={BackSide} />
        </instancedMesh>
      )}
      <instancedMesh ref={body} args={[undefined, undefined, atoms.length]} frustumCulled={false}>
        <sphereGeometry args={[1, segments, segments]} />
        <meshStandardMaterial vertexColors roughness={0.35} metalness={0.1} />
      </instancedMesh>
    </>
  )
}
