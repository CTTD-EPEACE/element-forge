import { Canvas } from '@react-three/fiber'
import { Component, useMemo } from 'react'
import type { ReactNode } from 'react'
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

function SceneFallback({ color, symbol }: { color: string; symbol?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-900/40 p-4 text-center">
      <svg viewBox="0 0 64 64" className="h-16 w-16" aria-hidden="true">
        <g fill="none" stroke="#64748b" strokeWidth="2">
          <ellipse cx="32" cy="32" rx="26" ry="10" />
          <ellipse cx="32" cy="32" rx="26" ry="10" transform="rotate(60 32 32)" />
          <ellipse cx="32" cy="32" rx="26" ry="10" transform="rotate(120 32 32)" />
        </g>
        <circle cx="32" cy="32" r="9" fill={color} />
        {symbol && (
          <text
            x="32"
            y="35"
            textAnchor="middle"
            fontSize="8"
            fontWeight="600"
            fill="#0f172a"
          >
            {symbol}
          </text>
        )}
      </svg>
      <p className="text-xs font-medium text-slate-300">3D preview unavailable</p>
      <p className="max-w-60 text-[10px] leading-snug text-slate-500">
        WebGL is disabled in this browser. Enable hardware acceleration (Edge:
        Settings → System) or use Chrome. A full 2D molecule view lands with EF-33.
      </p>
    </div>
  )
}

/** 3D preview that degrades to a static fallback when WebGL is unavailable. */
export default function ScenePreview({ color, symbol }: { color: string; symbol?: string }) {
  const webgl = useMemo(() => supportsWebGL(), [])

  if (!webgl) return <SceneFallback color={color} symbol={symbol} />

  return (
    <SceneErrorBoundary fallback={<SceneFallback color={color} symbol={symbol} />}>
      <Canvas camera={{ position: [0, 0, 6], fov: 45 }}>
        <AtomPreview color={color} />
      </Canvas>
    </SceneErrorBoundary>
  )
}
