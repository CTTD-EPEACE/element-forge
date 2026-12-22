import { Canvas } from '@react-three/fiber'
import { Component, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Element } from '../data/element'
import Atom2D from './Atom2D'
import AtomPreview from './AtomPreview'

/** Best-effort WebGL availability check (Edge/VM setups can disable it). */
function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

interface BoundaryProps {
  children: ReactNode
  fallback: ReactNode
}

class SceneErrorBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** 3D preview that degrades to a 2D shell diagram when WebGL is unavailable. */
export default function ScenePreview({ element }: { element: Element | null }) {
  const webgl = useMemo(() => supportsWebGL(), [])
  const [force3D, setForce3D] = useState(false)
  const color = element?.cpkColor ?? '#38bdf8'

  // The pre-check can be a false negative (transient context failure), so the
  // user can retry; the error boundary still protects against a hard failure.
  if (!webgl && !force3D) {
    return <Atom2D element={element} onRetry={() => setForce3D(true)} />
  }

  return (
    <SceneErrorBoundary fallback={<Atom2D element={element} />}>
      <Canvas camera={{ position: [0, 0, 6], fov: 45 }}>
        <AtomPreview color={color} />
      </Canvas>
    </SceneErrorBoundary>
  )
}
