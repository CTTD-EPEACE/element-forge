import { describe, expect, it } from 'vitest'
import {
  CONDITION_PRESETS,
  DEFAULT_CONDITIONS,
  resolveConditions,
  validateConditions,
} from './conditions'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const salt = mix(['Na', 1], ['Cl', 1])

describe('condition presets', () => {
  it('are all valid', () => {
    for (const preset of Object.values(CONDITION_PRESETS)) {
      expect(validateConditions(preset)).toEqual([])
    }
    expect(CONDITION_PRESETS.stp).toEqual(DEFAULT_CONDITIONS)
  })

  it('produce consistent phase and energy changes', () => {
    const stp = evaluateMix(salt, { conditions: CONDITION_PRESETS.stp })
    const hot = evaluateMix(salt, { conditions: CONDITION_PRESETS['high-temperature'] })

    expect(stp.material.phase.value).toBe('solid')
    expect(hot.material.phase.value).not.toBe('solid')
    expect(hot.thermodynamics.metrics.gibbsKjMol.value).not.toBe(
      stp.thermodynamics.metrics.gibbsKjMol.value,
    )
    expect(stp.conditions.temperatureK).toBe(298.15)
    expect(hot.conditions.temperatureK).toBe(1500)
  })
})

describe('validateConditions', () => {
  it('rejects out-of-range values with a clear message', () => {
    const errors = validateConditions({
      temperatureK: 0,
      pressureKPa: -1,
      durationS: -5,
      environment: 'space' as never,
    })
    expect(errors.map((error) => error.field).sort()).toEqual([
      'durationS',
      'environment',
      'pressureKPa',
      'temperatureK',
    ])
    for (const error of errors) expect(error.message.length).toBeGreaterThan(0)
  })

  it('accepts the defaults', () => {
    expect(validateConditions(DEFAULT_CONDITIONS)).toEqual([])
  })
})

describe('resolveConditions', () => {
  it('merges defaults and clamps to the supported ranges', () => {
    const resolved = resolveConditions({ temperatureK: 1e9, pressureKPa: -1 })
    expect(resolved.temperatureK).toBe(20_000)
    expect(resolved.pressureKPa).toBe(0.000001)
    expect(resolved.environment).toBe('air')
    expect(resolved.catalyst).toBeNull()
  })
})
