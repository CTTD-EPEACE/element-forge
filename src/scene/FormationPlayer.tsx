import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SCENE_GL } from './canvasOptions'
import { formationFrame } from './formation'
import FormationScene from './FormationScene'
import type { SceneGraph } from './graph'
import { forceLayout } from './layout'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'
import { supportsWebGL } from './webgl'

interface FormationPlayerProps {
  graph: SceneGraph
  enthalpyKjMol?: number | null
  className?: string
  /** Seconds for a full play-through. */
  durationSeconds?: number
}

/** Formation animation with a timeline scrubber, play/pause and replay (EF-29). */
export default function FormationPlayer({
  graph,
  enthalpyKjMol = null,
  className = '',
  durationSeconds = 4,
}: FormationPlayerProps) {
  const reducedMotion = usePrefersReducedMotion()
  const webgl = useMemo(() => supportsWebGL(), [])
  const laidOut = useMemo(() => forceLayout(graph, { seed: 1 }), [graph])

  const [progress, setProgress] = useState(reducedMotion ? 1 : 0)
  const [playing, setPlaying] = useState(!reducedMotion)
  const progressRef = useRef(progress)
  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  useEffect(() => {
    if (!playing || reducedMotion) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const delta = (now - last) / 1000
      last = now
      const next = Math.min(1, progressRef.current + delta / durationSeconds)
      progressRef.current = next
      setProgress(next)
      if (next < 1) raf = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, reducedMotion, durationSeconds])

  const frame = formationFrame(laidOut, progress, { enthalpyKjMol })
  const enthalpy =
    enthalpyKjMol === null ? 'ΔH unknown' : `ΔH ${enthalpyKjMol.toFixed(1)} kJ/mol`

  function togglePlay() {
    if (progress >= 1) {
      progressRef.current = 0
      setProgress(0)
      setPlaying(true)
      return
    }
    setPlaying((current) => !current)
  }

  function replay() {
    progressRef.current = 0
    setProgress(0)
    setPlaying(true)
  }

  return (
    <div className={`rounded-lg border border-slate-300 bg-white p-2 ${className}`}>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          Formation
        </h3>
        <span className="text-[11px] text-slate-500">
          {enthalpy} · {frame.mood}
        </span>
      </div>

      <div className="h-60 overflow-hidden rounded-md bg-slate-950/60">
        {webgl ? (
          <Canvas gl={SCENE_GL} camera={{ position: [0, 2, 8], fov: 45 }} dpr={[1, 2]}>
            <FormationScene
              graph={laidOut}
              progress={progress}
              enthalpyKjMol={enthalpyKjMol}
            />
          </Canvas>
        ) : (
          <div
            role="img"
            aria-label="Formation summary"
            className="flex h-full flex-col justify-center gap-1 p-3 text-[11px] text-slate-400"
          >
            <p>WebGL unavailable - timeline only</p>
            <div className="h-2 overflow-hidden rounded-full bg-slate-700">
              <div
                className={`h-full ${frame.mood === 'endothermic' ? 'bg-sky-400' : 'bg-orange-400'}`}
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
            <p className="text-slate-300">
              {Math.round(progress * 100)}% · {frame.visibleBonds}/{graph.bonds.length} bonds ·{' '}
              {frame.mood}
            </p>
          </div>
        )}
      </div>

      <div className="mt-1 flex items-center gap-1">
        <button
          type="button"
          aria-label={playing ? 'Pause formation' : 'Play formation'}
          onClick={togglePlay}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          aria-label="Replay formation"
          onClick={replay}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Replay
        </button>
        <input
          type="range"
          aria-label="Formation timeline"
          min={0}
          max={1}
          step={0.01}
          value={progress}
          onChange={(event) => {
            setPlaying(false)
            setProgress(Number(event.target.value))
          }}
          className="ml-1 w-full accent-sky-500"
        />
      </div>

      <p aria-live="polite" className="mt-1 text-[11px] text-slate-500">
        {Math.round(progress * 100)}% · bonds {frame.visibleBonds}/{graph.bonds.length} ·{' '}
        {enthalpy} · {frame.mood}
        {reducedMotion && ' · reduced motion: static final state'}
      </p>
    </div>
  )
}
