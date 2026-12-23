import { useState } from 'react'
import {
  CONDITION_LIMITS,
  CONDITION_PRESETS,
  ENVIRONMENTS,
  validateConditions,
  type ConditionPresetId,
  type ExperimentConditions,
} from '../engine/conditions'

const PRESET_LABELS: Record<ConditionPresetId, string> = {
  stp: 'STP',
  'high-temperature': 'High T',
  aqueous: 'Aqueous',
  inert: 'Inert',
}

interface ExperimentConfigProps {
  value: ExperimentConditions
  onChange: (conditions: ExperimentConditions) => void
}

/** Temperature, pressure, catalyst, duration and environment controls (EF-39). */
export default function ExperimentConfig({ value, onChange }: ExperimentConfigProps) {
  const [errors, setErrors] = useState<string[]>([])

  function update(patch: Partial<ExperimentConditions>) {
    const next = { ...value, ...patch }
    const problems = validateConditions(next)
    setErrors(problems.map((problem) => problem.message))
    if (problems.length === 0) onChange(next)
  }

  const fieldClass =
    'rounded border border-slate-700 bg-slate-950/60 px-1.5 py-0.5 text-[11px] text-slate-200 outline-none focus:border-sky-500'

  return (
    <section
      aria-label="Experiment conditions"
      className="rounded-lg border border-slate-800 bg-slate-900/40 p-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
          Conditions
        </h2>
        <div role="group" aria-label="Condition presets" className="flex flex-wrap gap-1">
          {(Object.keys(CONDITION_PRESETS) as ConditionPresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setErrors([])
                onChange({ ...CONDITION_PRESETS[id] })
              }}
              className="rounded-full border border-slate-700 px-2 py-0.5 text-[11px] text-slate-400 transition hover:border-slate-500 hover:text-slate-200"
            >
              {PRESET_LABELS[id]}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-1 grid grid-cols-2 gap-1.5 text-[11px] text-slate-400 sm:grid-cols-3">
        <label className="flex flex-col gap-0.5">
          Temperature (K)
          <input
            type="number"
            className={fieldClass}
            value={value.temperatureK}
            min={CONDITION_LIMITS.temperatureK.min}
            max={CONDITION_LIMITS.temperatureK.max}
            step={1}
            onChange={(event) => update({ temperatureK: Number(event.target.value) })}
          />
        </label>

        <label className="flex flex-col gap-0.5">
          Pressure (kPa)
          <input
            type="number"
            className={fieldClass}
            value={value.pressureKPa}
            min={CONDITION_LIMITS.pressureKPa.min}
            max={CONDITION_LIMITS.pressureKPa.max}
            step={1}
            onChange={(event) => update({ pressureKPa: Number(event.target.value) })}
          />
        </label>

        <label className="flex flex-col gap-0.5">
          Duration (s)
          <input
            type="number"
            className={fieldClass}
            value={value.durationS}
            min={CONDITION_LIMITS.durationS.min}
            max={CONDITION_LIMITS.durationS.max}
            step={60}
            onChange={(event) => update({ durationS: Number(event.target.value) })}
          />
        </label>

        <label className="flex flex-col gap-0.5">
          Catalyst
          <input
            type="text"
            className={fieldClass}
            value={value.catalyst ?? ''}
            placeholder="none"
            onChange={(event) => update({ catalyst: event.target.value.trim() || null })}
          />
        </label>

        <label className="flex flex-col gap-0.5">
          Environment
          <select
            className={fieldClass}
            value={value.environment}
            onChange={(event) =>
              update({ environment: event.target.value as ExperimentConditions['environment'] })
            }
          >
            {ENVIRONMENTS.map((environment) => (
              <option key={environment} value={environment}>
                {environment}
              </option>
            ))}
          </select>
        </label>
      </div>

      {errors.length > 0 && (
        <ul role="alert" aria-label="Condition errors" className="mt-1 text-[11px] text-rose-300">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <p className="mt-1 text-[11px] text-slate-500">
        {value.temperatureK} K · {value.pressureKPa} kPa · {value.environment} ·{' '}
        {value.durationS} s · catalyst {value.catalyst ?? 'none'}
      </p>
    </section>
  )
}
