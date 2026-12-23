import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'
import { MATTER_STATES, type StateBondingOverview } from './types'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const overview = (input: ElementMix, temperatureK = 298.15): StateBondingOverview =>
  evaluateMix(input, { conditions: { temperatureK } }).stateBonding

const state = (result: StateBondingOverview, id: (typeof MATTER_STATES)[number]) =>
  result.states.find((item) => item.state === id)!

describe('stateBondingOverview', () => {
  it('describes salt bonding in every state', () => {
    const salt = overview(mix(['Na', 1], ['Cl', 1]))
    expect(salt.current).toBe('solid')
    expect(state(salt, 'solid')).toMatchObject({
      form: 'lattice',
      label: 'Ionic lattice',
      carriers: 'none',
      bondRetention: 1,
    })
    expect(state(salt, 'liquid')).toMatchObject({ form: 'ionic-mobile', carriers: 'ions' })
    expect(state(salt, 'plasma')).toMatchObject({ form: 'ionized', carriers: 'both', bondRetention: 0 })
  })

  it('follows the conditions for the current state', () => {
    const salt = mix(['Na', 1], ['Cl', 1])
    expect(overview(salt, 298.15).current).toBe('solid')
    expect(overview(salt, 1300).current).toBe('liquid')
    expect(overview(salt, 12_000).current).toBe('plasma')
  })

  it('keeps metals metallic and noble gases atomic', () => {
    const iron = overview(mix(['Fe', 1]))
    expect(state(iron, 'solid').form).toBe('metallic')
    expect(state(iron, 'liquid').form).toBe('metallic')
    expect(state(iron, 'gas').form).toBe('atomic')

    const helium = overview(mix(['He', 1]))
    expect(state(helium, 'gas').label).toBe('Monatomic gas')
    expect(state(helium, 'gas').form).toBe('atomic')
  })

  it('never increases bond retention from solid to plasma', () => {
    for (const input of [
      mix(['H', 2], ['O', 1]),
      mix(['Fe', 1]),
      mix(['Na', 1], ['Cl', 1]),
      mix(['He', 1]),
    ]) {
      const result = overview(input)
      const retention = MATTER_STATES.map((id) => state(result, id).bondRetention)
      for (let index = 1; index < retention.length; index++) {
        expect(retention[index]).toBeLessThanOrEqual(retention[index - 1])
      }
    }
  })

  it('gives every state a label and explanation, and is deterministic', () => {
    const result = overview(mix(['Si', 1], ['O', 2]))
    expect(result.states).toHaveLength(4)
    for (const item of result.states) {
      expect(item.label.length).toBeGreaterThan(0)
      expect(item.explanation.length).toBeGreaterThan(0)
      expect(item.confidence).toBeDefined()
    }
    expect(overview(mix(['Si', 1], ['O', 2]))).toEqual(result)
  })
})
