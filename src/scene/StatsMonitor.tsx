import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import type { QualityLevel } from './quality'

interface StatsMonitorProps {
  quality: QualityLevel
  atoms: number
  bonds: number
}

/** Dev-only FPS / instance monitor; compiled out of production builds. */
export default function StatsMonitor({ quality, atoms, bonds }: StatsMonitorProps) {
  const [fps, setFps] = useState(0)
  const frames = useRef(0)
  const elapsed = useRef(0)

  useFrame((_, delta) => {
    frames.current += 1
    elapsed.current += delta
    if (elapsed.current >= 1) {
      setFps(Math.round(frames.current / elapsed.current))
      frames.current = 0
      elapsed.current = 0
    }
  })

  if (!import.meta.env.DEV) return null

  return (
    <Html position={[-2.2, 2.2, 0]} zIndexRange={[10, 0]}>
      <div className="rounded border border-slate-700 bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
        {fps} fps · {atoms} atoms · {bonds} bonds · {quality}
      </div>
    </Html>
  )
}
