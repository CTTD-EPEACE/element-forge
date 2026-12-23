import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { diffEvaluations } from '../engine/diff'
import type { EngineEvaluation } from '../engine/evaluate'
import { explainDiff, groupExplanations } from '../engine/explain'
import { SCENE_GL } from './canvasOptions'
import { buildDiffNarrative, directionColor, directionGlyph, directionLabel } from './diffNarrative'
import DiffScene from './DiffScene'
import { buildSceneGraph } from './graph'
import { forceLayout } from './layout'
import { supportsWebGL } from './webgl'

interface DiffPlayerProps {
  before: EngineEvaluation
  after: EngineEvaluation
  className?: string
}

/** Stepped before/after diff with a narrative panel and text alternative (EF-37). */
export default function DiffPlayer({ before, after, className = '' }: DiffPlayerProps) {
  const diff = useMemo(() => diffEvaluations(before, after), [before, after])
  const narrative = useMemo(() => buildDiffNarrative(diff), [diff])
  const explanationGroups = useMemo(
    () => groupExplanations(explainDiff(diff)),
    [diff],
  )
  const beforeGraph = useMemo(() => forceLayout(buildSceneGraph(before), { seed: 1 }), [before])
  const afterGraph = useMemo(() => forceLayout(buildSceneGraph(after), { seed: 1 }), [after])
  const webgl = useMemo(() => supportsWebGL(), [])

  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const stepRef = useRef(step)
  useEffect(() => {
    stepRef.current = step
  }, [step])

  useEffect(() => {
    if (!playing || narrative.length === 0) return
    const timer = setInterval(() => {
      if (stepRef.current >= narrative.length) {
        setPlaying(false)
        return
      }
      stepRef.current += 1
      setStep(stepRef.current)
    }, 1200)
    return () => clearInterval(timer)
  }, [playing, narrative.length])

  const current =
    step === 0 ? null : (narrative[Math.min(step, narrative.length) - 1] ?? null)
  const highlight = current?.atoms ?? []
  const highlightColor = current ? directionColor(current.direction) : '#facc15'

  const beforeH = before.thermodynamics.metrics.enthalpyKjMol.value
  const afterH = after.thermodynamics.metrics.enthalpyKjMol.value
  const energyDirection: 1 | -1 | 0 =
    beforeH !== null && afterH !== null
      ? afterH < beforeH
        ? 1
        : afterH > beforeH
          ? -1
          : 0
      : 0

  return (
    <div className={`rounded-lg border border-slate-300 bg-white p-2 ${className}`}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          Before / after
        </h3>
        <span className="text-[11px] text-slate-500">
          {diff.empty ? 'no changes' : `${narrative.length} changes`}
        </span>
      </div>

      <div className="mb-1 flex justify-between text-[11px] text-slate-500">
        <span>Before: {before.formula}</span>
        <span>After: {after.formula}</span>
      </div>

      <div className="h-60 overflow-hidden rounded-md bg-slate-950/60">
        {webgl ? (
          <Canvas gl={SCENE_GL} camera={{ position: [0, 1.5, 11], fov: 45 }} dpr={[1, 2]}>
            <DiffScene
              before={beforeGraph}
              after={afterGraph}
              highlight={highlight}
              highlightColor={highlightColor}
              progress={narrative.length === 0 ? 1 : step / narrative.length}
              energyDirection={energyDirection}
            />
          </Canvas>
        ) : (
          <div
            role="img"
            aria-label="Before and after summary"
            className="grid h-full grid-cols-2 gap-2 p-3 text-[11px] text-slate-400"
          >
            <div>
              <h4 className="font-semibold text-slate-200">Before</h4>
              <p>{before.formula}</p>
              <p>plausibility {before.plausibility.plausibility.value?.toFixed(2) ?? 'unknown'}</p>
              <p>ΔH {beforeH ?? 'unknown'} kJ/mol</p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-200">After</h4>
              <p>{after.formula}</p>
              <p>plausibility {after.plausibility.plausibility.value?.toFixed(2) ?? 'unknown'}</p>
              <p>ΔH {afterH ?? 'unknown'} kJ/mol</p>
            </div>
          </div>
        )}
      </div>

      <div className="mt-1 flex items-center gap-1">
        <button
          type="button"
          aria-label="Previous change"
          onClick={() => {
            setPlaying(false)
            setStep((value) => Math.max(0, value - 1))
          }}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          ◀
        </button>
        <button
          type="button"
          aria-label={playing ? 'Pause diff' : 'Play diff'}
          onClick={() => setPlaying((value) => !value)}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          aria-label="Next change"
          onClick={() => {
            setPlaying(false)
            setStep((value) => Math.min(narrative.length, value + 1))
          }}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          ▶
        </button>
        <input
          type="range"
          aria-label="Diff timeline"
          min={0}
          max={narrative.length}
          step={1}
          value={Math.min(step, narrative.length)}
          onChange={(event) => {
            setPlaying(false)
            setStep(Number(event.target.value))
          }}
          className="ml-1 w-full accent-sky-500"
        />
      </div>

      {narrative.length === 0 ? (
        <p className="mt-1 text-[11px] text-slate-500">
          No changes - the two runs are identical.
        </p>
      ) : (
        <ol
          aria-label="What changed and why (text alternative)"
          className="mt-1 max-h-40 space-y-0.5 overflow-y-auto text-[11px]"
        >
          {narrative.map((entry, index) => (
            <li
              key={entry.id}
              aria-current={step === index + 1 ? 'step' : undefined}
              className="flex gap-1"
            >
              <span aria-hidden style={{ color: directionColor(entry.direction) }}>
                {directionGlyph(entry.direction)}
              </span>
              <span className="sr-only">{directionLabel(entry.direction)}: </span>
              <span className={step === index + 1 ? 'text-slate-900' : 'text-slate-500'}>
                {entry.text}
                <span className="text-slate-500"> · {entry.confidence}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      {explanationGroups.length > 0 && (
        <details className="mt-1 text-[11px] text-slate-500">
          <summary className="cursor-pointer text-slate-500 hover:text-slate-700">
            Rule explanations
          </summary>
          <div className="mt-1 space-y-1">
            {explanationGroups.map((group) => (
              <div key={group.category}>
                <h4 className="uppercase tracking-widest text-slate-500">{group.category}</h4>
                <ul className="list-disc pl-4">
                  {group.explanations.map((explanation) => (
                    <li key={explanation.id} className={explanation.hedged ? 'text-amber-800/80' : ''}>
                      {explanation.text}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
