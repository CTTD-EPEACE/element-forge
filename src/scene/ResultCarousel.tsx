import { Canvas } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import type { RankedResult } from '../engine/ranking'
import { indexForKey, visibleWindow } from './carousel'
import { buildSceneGraph } from './graph'
import AtomInstances from './AtomInstances'
import BondInstances from './BondInstances'
import { SCENE_GL } from './canvasOptions'
import { atomInstances, bondSegments } from './instancing'
import { forceLayout } from './layout'
import type { PaletteId } from './palettes'
import StructurePreview from './StructurePreview'
import { supportsWebGL } from './webgl'

interface ResultCarouselProps {
  /** Ranked top-N from EF-25. */
  results: RankedResult[]
  palette?: PaletteId
  /** How many neighbours to pre-mount on each side. */
  radius?: number
  className?: string
}

/** Browse the ranked top-N as mini 3D scenes, with the active one expanded (EF-31). */
export default function ResultCarousel({
  results,
  palette = 'cpk',
  radius = 1,
  className = '',
}: ResultCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [sharedCamera, setSharedCamera] = useState(true)
  const webgl = useMemo(() => supportsWebGL(), [])

  const active = results[activeIndex] ?? null
  const windowIndices = visibleWindow(results.length, activeIndex, radius)

  if (results.length === 0) {
    return <p className={`text-xs text-slate-500 ${className}`}>No ranked results yet.</p>
  }

  return (
    <section className={`rounded-lg border border-slate-300 bg-white p-2 ${className}`}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          Top results
        </h3>
        <label className="flex items-center gap-1 text-[11px] text-slate-500">
          <input
            type="checkbox"
            checked={sharedCamera}
            onChange={(event) => setSharedCamera(event.target.checked)}
          />
          Shared camera
        </label>
      </div>

      <div
        role="listbox"
        aria-label="Ranked results"
        aria-activedescendant={`carousel-item-${activeIndex}`}
        tabIndex={0}
        onKeyDown={(event) => {
          const next = indexForKey(event.key, activeIndex, results.length)
          if (next === null) return
          event.preventDefault()
          setActiveIndex(next)
        }}
        className="flex gap-1 overflow-x-auto rounded-md border border-slate-300 p-1 outline-none focus-visible:border-sky-500"
      >
        {windowIndices.map((index) => {
          const result = results[index]
          const selected = index === activeIndex
          return (
            <div
              key={result.canonical}
              id={`carousel-item-${index}`}
              role="option"
              aria-selected={selected}
              data-testid={`mini-scene-${index}`}
              onClick={() => setActiveIndex(index)}
              className={`w-24 shrink-0 cursor-pointer rounded border p-1 text-[11px] ${
                selected
                  ? 'border-sky-400 bg-sky-50 text-sky-700'
                  : 'border-slate-300 text-slate-500 hover:border-slate-400'
              }`}
            >
              <div className="flex items-baseline justify-between">
                <span className="font-semibold">#{result.rank}</span>
                <span className="tabular-nums text-slate-500">{result.score.toFixed(2)}</span>
              </div>
              <MiniScene
                result={result}
                palette={palette}
                sharedCamera={sharedCamera}
                offset={index}
                webgl={webgl}
              />
              <div className="truncate text-center">{result.formula}</div>
            </div>
          )
        })}
      </div>

      {active && (
        <>
          <StructurePreview
            graph={buildSceneGraph(active.evaluation)}
            title={`#${active.rank} ${active.formula}`}
            className="mt-2"
          />
          <ul aria-label="Why this result ranks here" className="mt-1 space-y-0.5 text-[11px] text-slate-500">
            {active.explanation.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

interface MiniSceneProps {
  result: RankedResult
  palette: PaletteId
  sharedCamera: boolean
  offset: number
  webgl: boolean
}

function MiniScene({ result, palette, sharedCamera, offset, webgl }: MiniSceneProps) {
  const graph = useMemo(
    () => forceLayout(buildSceneGraph(result.evaluation), { seed: 1, iterations: 60 }),
    [result],
  )
  const atoms = useMemo(() => atomInstances(graph, palette), [graph, palette])
  const bonds = useMemo(() => bondSegments(graph), [graph])

  if (!webgl) {
    return (
      <div
        aria-hidden
        className="my-1 flex h-10 items-center justify-center rounded bg-slate-950/60 text-[11px] text-slate-400"
      >
        {graph.atoms.length} atoms
      </div>
    )
  }

  return (
    <div className="my-1 h-10 overflow-hidden rounded bg-slate-950/60">
      <Canvas
        gl={SCENE_GL}
        camera={{ position: sharedCamera ? [0, 2, 8] : [offset * 0.6, 2, 8], fov: 45 }}
        dpr={[1, 1.5]}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[4, 6, 4]} intensity={1.2} />
        <AtomInstances atoms={atoms} segments={8} outline={false} />
        <BondInstances bonds={bonds} radialSegments={6} />
      </Canvas>
    </div>
  )
}
