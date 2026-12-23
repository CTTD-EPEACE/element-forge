import { useEffect, useMemo, useRef, useState } from 'react'
import type { EngineEvaluation } from '../engine/evaluate'
import { buildReactionProfile, TRANSITION_AT } from '../engine/progress'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

const WIDTH = 640
const HEIGHT = 240
const PADDING = 28

function energyAt(
  curve: { progress: number; energyKjMol: number }[],
  progress: number,
): number {
  if (curve.length === 0) return 0
  const index = Math.min(
    curve.length - 1,
    Math.max(0, Math.round(progress * (curve.length - 1))),
  )
  return curve[index].energyKjMol
}

interface ReactionProgressProps {
  evaluation: EngineEvaluation
}

/** Energy-path animation with stage readouts, scrubber and reduced-motion mode (EF-40). */
export default function ReactionProgress({ evaluation }: ReactionProgressProps) {
  const profile = useMemo(() => buildReactionProfile(evaluation), [evaluation])
  const reducedMotion = usePrefersReducedMotion()
  const [progress, setProgress] = useState(reducedMotion ? 1 : 0)
  const [playing, setPlaying] = useState(false)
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
      const next = Math.min(1, progressRef.current + delta / profile.durationS)
      progressRef.current = next
      setProgress(next)
      if (next < 1) raf = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, reducedMotion, profile.durationS])

  const energies = profile.curve.map((point) => point.energyKjMol)
  const minEnergy = Math.min(...energies, 0)
  const maxEnergy = Math.max(...energies, 1)
  const span = Math.max(maxEnergy - minEnergy, 1)

  const toX = (value: number) => PADDING + value * (WIDTH - 2 * PADDING)
  const chartBottom = HEIGHT - 42
  const toY = (energy: number) =>
    PADDING + (1 - (energy - minEnergy) / span) * (chartBottom - PADDING)

  const energyTicks = Array.from(
    { length: 4 },
    (_, index) => minEnergy + (span * index) / 3,
  )
  const progressTicks = [0, 0.25, 0.5, 0.75, 1]

  const path = profile.curve
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'}${toX(point.progress).toFixed(1)},${toY(point.energyKjMol).toFixed(1)}`,
    )
    .join(' ')

  const currentEnergy = energyAt(profile.curve, progress)
  const stage =
    progress >= 1
      ? profile.stages[2]
      : progress >= TRANSITION_AT
        ? profile.stages[1]
        : profile.stages[0]

  return (
    <section
      aria-label="Reaction progress"
      className="rounded-lg border border-slate-300 bg-white p-2"
    >
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          Reaction progress
        </h3>
        <span className="text-[11px] text-slate-500">
          {profile.endothermic ? 'endothermic' : 'exothermic'} · barrier{' '}
          {profile.activationKjMol} kJ/mol · {profile.durationS}s
        </span>
      </div>

      <svg
        role="img"
        aria-label={`Energy path: reactants 0, barrier ${profile.activationKjMol}, products ${profile.enthalpyKjMol} kJ/mol`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mx-auto w-full max-w-2xl rounded-md bg-slate-50"
      >
        <text x={PADDING - 6} y={PADDING - 8} textAnchor="end" fontSize={10} fill="#94a3b8">
          kJ/mol
        </text>

        {energyTicks.map((value) => (
          <g key={value}>
            <line
              x1={PADDING}
              y1={toY(value)}
              x2={WIDTH - PADDING}
              y2={toY(value)}
              stroke="#e2e8f0"
              strokeWidth={0.5}
            />
            <text
              x={PADDING - 6}
              y={toY(value) + 3}
              textAnchor="end"
              fontSize={9}
              fill="#94a3b8"
            >
              {value.toFixed(0)}
            </text>
          </g>
        ))}

        {progressTicks.map((value) => (
          <g key={value}>
            <line
              x1={toX(value)}
              y1={PADDING}
              x2={toX(value)}
              y2={chartBottom}
              stroke="#e2e8f0"
              strokeWidth={0.5}
            />
            <text
              x={toX(value)}
              y={chartBottom + 14}
              textAnchor="middle"
              fontSize={9}
              fill="#94a3b8"
            >
              {Math.round(value * 100)}%
            </text>
          </g>
        ))}

        <line
          x1={PADDING}
          y1={toY(0)}
          x2={WIDTH - PADDING}
          y2={toY(0)}
          stroke="#cbd5e1"
          strokeDasharray="3 3"
        />
        <path d={path} fill="none" stroke="#0284c7" strokeWidth={2} />
        {profile.stages.map((item) => (
          <g key={item.id}>
            <circle
              cx={toX(item.progress)}
              cy={toY(item.energyKjMol)}
              r={3}
              fill={item.id === stage.id ? '#d97706' : '#64748b'}
            />
            <text
              x={Math.min(WIDTH - 40, Math.max(40, toX(item.progress)))}
              y={HEIGHT - 5}
              textAnchor="middle"
              fontSize={12}
              fill="#475569"
            >
              {item.label}
            </text>
          </g>
        ))}
        <circle cx={toX(progress)} cy={toY(currentEnergy)} r={5} fill="#d97706" />
        <text
          x={Math.min(WIDTH - 70, toX(progress) + 10)}
          y={Math.max(12, toY(currentEnergy) - 8)}
          fontSize={10}
          fill="#334155"
        >
          {currentEnergy.toFixed(0)} kJ/mol · {(progress * 100).toFixed(0)}%
        </text>
      </svg>

      <div className="mt-1 flex items-center gap-1">
        <button
          type="button"
          aria-label={playing ? 'Pause progress' : 'Play progress'}
          onClick={() => setPlaying((value) => !value)}
          disabled={reducedMotion}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400 disabled:opacity-40"
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          aria-label="Reaction timeline"
          min={0}
          max={1}
          step={0.01}
          value={progress}
          onChange={(event) => {
            setPlaying(false)
            setProgress(Number(event.target.value))
          }}
          className="w-full accent-sky-500"
        />
      </div>

      <div className="mt-1 flex flex-wrap gap-1">
        {profile.stages.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={stage.id === item.id}
            onClick={() => {
              setPlaying(false)
              setProgress(item.progress)
            }}
            className={`rounded-full border px-2 py-0.5 text-[11px] ${
              stage.id === item.id
                ? 'border-sky-400 bg-sky-50 text-sky-700'
                : 'border-slate-300 text-slate-500 hover:border-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-1 text-[11px] text-slate-500">
        <p className="text-slate-700">
          {stage.label}: energy {currentEnergy} kJ/mol
        </p>
        <p>
          ΔH {stage.enthalpyKjMol} kJ/mol · ΔG {stage.gibbsKjMol} kJ/mol ·{' '}
          {stage.note}
        </p>
        {reducedMotion && (
          <p className="text-slate-500">
            Reduced motion: the curve is static; use the timeline to step through the stages.
          </p>
        )}
      </div>
    </section>
  )
}
