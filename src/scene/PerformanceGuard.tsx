import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { nextQuality, type QualityLevel } from './quality'

interface PerformanceGuardProps {
  quality: QualityLevel
  atomCount: number
  onQualityChange: (quality: QualityLevel) => void
}

const SAMPLE_SECONDS = 2

/**
 * Measures FPS in two-second windows and reports a quality change when the
 * frame rate is too low (or comfortably high).
 */
export default function PerformanceGuard({
  quality,
  atomCount,
  onQualityChange,
}: PerformanceGuardProps) {
  const frames = useRef(0)
  const elapsed = useRef(0)

  useFrame((_, delta) => {
    frames.current += 1
    elapsed.current += delta
    if (elapsed.current < SAMPLE_SECONDS) return

    const fps = frames.current / elapsed.current
    const next = nextQuality(quality, fps, atomCount)
    if (next !== quality) onQualityChange(next)
    frames.current = 0
    elapsed.current = 0
  })

  return null
}
