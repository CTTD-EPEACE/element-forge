import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { QualityLevel } from './quality'

interface StatsMonitorProps {
  quality: QualityLevel
  atoms: number
  bonds: number
  /** Reports once per second while in development builds. */
  onStats: (stats: {
    fps: number
    atoms: number
    bonds: number
    quality: QualityLevel
  }) => void
}

/**
 * Dev-only FPS / instance sampler. It renders nothing itself: the numbers are
 * shown in the DOM by the caller, which avoids drei's <Html> portals (their
 * manual DOM cleanup can throw removeChild errors when a canvas unmounts).
 */
export default function StatsMonitor({ quality, atoms, bonds, onStats }: StatsMonitorProps) {
  const frames = useRef(0)
  const elapsed = useRef(0)

  useFrame((_, delta) => {
    frames.current += 1
    elapsed.current += delta
    if (elapsed.current < 1) return

    const fps = Math.round(frames.current / elapsed.current)
    frames.current = 0
    elapsed.current = 0
    if (import.meta.env.DEV) onStats({ fps, atoms, bonds, quality })
  })

  return null
}
