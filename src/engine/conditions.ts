/**
 * Experiment conditions (EF-39).
 *
 * Temperature and pressure feed the material phase and the Gibbs energy;
 * catalyst, duration and environment are recorded in the manifest and the
 * circumstances note. Presets cover the common setups.
 */

export const ENVIRONMENTS = ['air', 'inert', 'aqueous', 'vacuum'] as const
export type Environment = (typeof ENVIRONMENTS)[number]

export interface ExperimentConditions {
  temperatureK: number
  pressureKPa: number
  /** Free-text catalyst name, or null for none. */
  catalyst: string | null
  durationS: number
  environment: Environment
}

export const DEFAULT_CONDITIONS: ExperimentConditions = {
  temperatureK: 298.15,
  pressureKPa: 101.325,
  catalyst: null,
  durationS: 0,
  environment: 'air',
}

export const CONDITION_LIMITS = {
  temperatureK: { min: 1, max: 20_000 },
  pressureKPa: { min: 1e-6, max: 1e7 },
  durationS: { min: 0, max: 1e9 },
} as const

export type ConditionPresetId = 'stp' | 'high-temperature' | 'aqueous' | 'inert'

export const CONDITION_PRESETS: Record<ConditionPresetId, ExperimentConditions> = {
  stp: { ...DEFAULT_CONDITIONS },
  'high-temperature': {
    temperatureK: 1500,
    pressureKPa: 101.325,
    catalyst: null,
    durationS: 3600,
    environment: 'air',
  },
  aqueous: {
    temperatureK: 298.15,
    pressureKPa: 101.325,
    catalyst: null,
    durationS: 3600,
    environment: 'aqueous',
  },
  inert: {
    temperatureK: 298.15,
    pressureKPa: 101.325,
    catalyst: null,
    durationS: 3600,
    environment: 'inert',
  },
}

export interface ConditionError {
  field: keyof ExperimentConditions
  message: string
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/** All range errors for the given (partial) conditions. Empty means valid. */
export function validateConditions(input: Partial<ExperimentConditions>): ConditionError[] {
  const errors: ConditionError[] = []

  const temperature = input.temperatureK
  if (temperature !== undefined) {
    const { min, max } = CONDITION_LIMITS.temperatureK
    if (!Number.isFinite(temperature) || temperature < min || temperature > max) {
      errors.push({ field: 'temperatureK', message: `Temperature must be between ${min} and ${max} K.` })
    }
  }

  const pressure = input.pressureKPa
  if (pressure !== undefined) {
    const { min, max } = CONDITION_LIMITS.pressureKPa
    if (!Number.isFinite(pressure) || pressure < min || pressure > max) {
      errors.push({ field: 'pressureKPa', message: `Pressure must be between ${min} and ${max} kPa.` })
    }
  }

  const duration = input.durationS
  if (duration !== undefined) {
    const { min, max } = CONDITION_LIMITS.durationS
    if (!Number.isFinite(duration) || duration < min || duration > max) {
      errors.push({ field: 'durationS', message: `Duration must be between ${min} and ${max} s.` })
    }
  }

  if (input.environment !== undefined && !ENVIRONMENTS.includes(input.environment)) {
    errors.push({ field: 'environment', message: `Environment must be one of ${ENVIRONMENTS.join(', ')}.` })
  }

  if (input.catalyst !== undefined && input.catalyst !== null && input.catalyst.length > 64) {
    errors.push({ field: 'catalyst', message: 'Catalyst names are limited to 64 characters.' })
  }

  return errors
}

/**
 * Merge with the defaults and clamp to the supported ranges. The UI validates
 * first and shows the errors; the engine stays total and never throws.
 */
export function resolveConditions(
  input: Partial<ExperimentConditions> = {},
): ExperimentConditions {
  const merged = { ...DEFAULT_CONDITIONS, ...input }
  return {
    temperatureK: Number(
      clamp(
        Number.isFinite(merged.temperatureK) ? merged.temperatureK : DEFAULT_CONDITIONS.temperatureK,
        CONDITION_LIMITS.temperatureK.min,
        CONDITION_LIMITS.temperatureK.max,
      ).toFixed(2),
    ),
    pressureKPa: Number(
      clamp(
        Number.isFinite(merged.pressureKPa) ? merged.pressureKPa : DEFAULT_CONDITIONS.pressureKPa,
        CONDITION_LIMITS.pressureKPa.min,
        CONDITION_LIMITS.pressureKPa.max,
      ),
    ),
    catalyst: merged.catalyst ?? null,
    durationS: Number(
      clamp(
        Number.isFinite(merged.durationS) ? merged.durationS : DEFAULT_CONDITIONS.durationS,
        CONDITION_LIMITS.durationS.min,
        CONDITION_LIMITS.durationS.max,
      ),
    ),
    environment: ENVIRONMENTS.includes(merged.environment) ? merged.environment : 'air',
  }
}
