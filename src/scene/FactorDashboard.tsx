import { useMemo, useState } from 'react'
import type { EngineEvaluation } from '../engine/evaluate'
import {
  applyFactorOverrides,
  buildFactorGauges,
  flipThreshold,
  SUCCESS_THRESHOLD,
  verdictFor,
  weightedFactorScore,
  type FactorId,
} from './factorGauges'
import { elementFactorHeatmap } from './heatmapData'
import FactorGaugeChart from './FactorGaugeChart'
import FactorHeatmap from './FactorHeatmap'

/**
 * Weighted success/failure view for one evaluation (EF-66), with runtime
 * factor tuning (sliders) so a researcher can find the exact value where the
 * outcome flips (EF-66 follow-up).
 */
export default function FactorDashboard({ evaluation }: { evaluation: EngineEvaluation }) {
  const base = useMemo(() => buildFactorGauges(evaluation), [evaluation])
  const [overrides, setOverrides] = useState<Partial<Record<FactorId, number>>>({})
  const gauges = useMemo(() => applyFactorOverrides(base, overrides), [base, overrides])
  const heatmap = useMemo(() => elementFactorHeatmap(evaluation), [evaluation])

  const score = weightedFactorScore(gauges)
  const verdict = verdictFor(score)
  const limiting = gauges.find((gauge) => gauge.limiting)
  const threshold = limiting ? flipThreshold(gauges, limiting.id) : null

  return (
    <div className="space-y-2">
      <section
        aria-label="Factor tuning"
        className="rounded-lg border border-slate-300 bg-white p-2"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
            Tune factors
          </h3>
          <button
            type="button"
            onClick={() => setOverrides({})}
            disabled={Object.keys(overrides).length === 0}
            className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400 disabled:opacity-40"
          >
            Reset
          </button>
        </div>

        <p
          role="status"
          aria-label="Tuned factor score"
          className={`mt-1 rounded px-2 py-1 text-[11px] ${
            verdict === 'succeeds'
              ? 'border border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border border-rose-300 bg-rose-50 text-rose-700'
          }`}
        >
          Weighted score <strong>{score.toFixed(3)}</strong> →{' '}
          <strong>{verdict}</strong> (threshold {SUCCESS_THRESHOLD})
        </p>

        <ul className="mt-1 space-y-1">
          {gauges.map((gauge) => (
            <li key={gauge.id}>
              <label
                htmlFor={`factor-${gauge.id}`}
                className="flex items-baseline justify-between text-[11px] text-slate-600"
              >
                <span>
                  {gauge.label}
                  {gauge.overridden && <span className="text-sky-700"> (tuned)</span>}
                  {gauge.limiting && <span className="text-rose-600"> · limiting</span>}
                </span>
                <span className="tabular-nums">{gauge.value.toFixed(2)}</span>
              </label>
              <input
                id={`factor-${gauge.id}`}
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={gauge.value}
                aria-label={`${gauge.label} value`}
                onChange={(event) =>
                  setOverrides((current) => ({
                    ...current,
                    [gauge.id]: Number(event.target.value),
                  }))
                }
                className="w-full accent-sky-600"
              />
            </li>
          ))}
        </ul>

        {limiting && (
          <p className="mt-1 text-[11px] text-slate-500">
            {threshold === null
              ? `${limiting.label} alone cannot change the outcome at these values.`
              : verdict === 'succeeds'
                ? threshold <= 0
                  ? `Stays succeeding even if ${limiting.label} reaches 0.`
                  : `Falls if ${limiting.label} drops below ${threshold.toFixed(3)}.`
                : threshold >= 1
                  ? `${limiting.label} must reach 1 to succeed.`
                  : `Succeeds once ${limiting.label} reaches ${threshold.toFixed(3)}.`}
          </p>
        )}
      </section>

      <FactorGaugeChart gauges={gauges} />
      <FactorHeatmap data={heatmap} />
    </div>
  )
}
