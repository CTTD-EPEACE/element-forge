import type { ExperimentConditions } from '../engine/conditions'
import type { EngineEvaluation } from '../engine/evaluate'
import type { MatterState } from '../engine/types'

/** Representative temperatures for each state (the phase is still recomputed). */
export const STATE_TEMPERATURES: Record<MatterState, number> = {
  solid: 298.15,
  liquid: 1200,
  gas: 3000,
  plasma: 12_000,
}

interface MatterStatePanelProps {
  evaluation: EngineEvaluation
  /** Apply a condition patch (used by the temperature shortcuts). */
  onApplyConditions?: (patch: Partial<ExperimentConditions>) => void
}

/**
 * Bonding in each state of matter, with the state implied by the current
 * conditions highlighted. Researchers fine-tune T/P in the conditions panel.
 */
export default function MatterStatePanel({
  evaluation,
  onApplyConditions,
}: MatterStatePanelProps) {
  const overview = evaluation.stateBonding

  return (
    <section
      aria-label="States of matter"
      className="rounded-lg border border-slate-300 bg-white p-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          States of matter
        </h3>
        <span className="text-[11px] text-slate-500">
          current: <strong className="text-slate-700">{overview.current}</strong> at{' '}
          {evaluation.conditions.temperatureK} K / {evaluation.conditions.pressureKPa} kPa
        </span>
      </div>

      <ul className="mt-1 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {overview.states.map((item) => {
          const current = item.state === overview.current
          return (
            <li
              key={item.state}
              aria-current={current ? 'true' : undefined}
              className={`rounded-lg border p-2 ${
                current ? 'border-sky-400 bg-sky-50' : 'border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-baseline justify-between gap-1">
                <h4 className="text-[11px] font-semibold uppercase tracking-widest text-slate-600">
                  {item.state}
                </h4>
                {current && (
                  <span className="rounded-full border border-sky-400 px-1.5 text-[11px] text-sky-700">
                    current
                  </span>
                )}
              </div>

              <p className="mt-0.5 text-[11px] font-semibold text-slate-800">{item.label}</p>
              <p className="text-[11px] text-slate-500">
                {item.form} · carriers: {item.carriers}
              </p>

              <div
                role="img"
                aria-label={`Bond retention ${Math.round(item.bondRetention * 100)} percent`}
                className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200"
              >
                <div
                  className="h-full bg-sky-600 transition-[width] duration-500 motion-reduce:transition-none"
                  style={{ width: `${item.bondRetention * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                bonds kept: {Math.round(item.bondRetention * 100)}%
              </p>

              <p className="mt-1 text-[11px] leading-snug text-slate-600">{item.explanation}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">confidence: {item.confidence}</p>

              {onApplyConditions && (
                <button
                  type="button"
                  onClick={() =>
                    onApplyConditions({ temperatureK: STATE_TEMPERATURES[item.state] })
                  }
                  className="mt-1 rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
                >
                  Apply ~{STATE_TEMPERATURES[item.state]} K
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <p className="mt-1 text-[11px] text-slate-500">
        Applying a temperature sets a representative value; the actual phase is
        recomputed from the conditions (temperature, pressure).
      </p>
    </section>
  )
}
