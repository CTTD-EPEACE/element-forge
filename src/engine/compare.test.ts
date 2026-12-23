import { describe, expect, it } from 'vitest'
import { addPin, buildCompareTable, MAX_COMPARE, movePin, removePin } from './compare'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const water = evaluateMix(mix(['H', 2], ['O', 1]))
const salt = evaluateMix(mix(['Na', 1], ['Cl', 1]))
const iron = evaluateMix(mix(['Fe', 1]))
const gold = evaluateMix(mix(['Au', 1]))
const helium = evaluateMix(mix(['He', 1]))

describe('pin tray', () => {
  it('dedupes by run id and caps at four', () => {
    let pins = addPin([], water)
    expect(pins).toHaveLength(1)
    pins = addPin(pins, water)
    expect(pins).toHaveLength(1)

    for (const item of [salt, iron, gold, helium]) pins = addPin(pins, item)
    expect(pins).toHaveLength(MAX_COMPARE)
    expect(addPin(pins, helium)).toBe(pins)
  })

  it('removes and reorders pins', () => {
    const pins = [water, salt, iron]
    expect(removePin(pins, salt.runId).map((pin) => pin.formula)).toEqual([
      water.formula,
      iron.formula,
    ])
    expect(movePin(pins, iron.runId, -1).map((pin) => pin.formula)).toEqual([
      water.formula,
      iron.formula,
      salt.formula,
    ])
    expect(movePin(pins, water.runId, -1)).toBe(pins)
    expect(movePin(pins, iron.runId, 1)).toBe(pins)
  })
})

describe('buildCompareTable', () => {
  const table = buildCompareTable([water, salt, iron])

  it('has one row per metric, a value per pin and a zero baseline delta', () => {
    expect(table.length).toBeGreaterThan(0)
    for (const row of table) {
      expect(row.values).toHaveLength(3)
      expect(row.deltas).toHaveLength(3)
      if (row.values[0] !== null) expect(row.deltas[0]).toBe(0)
    }
  })

  it('marks best and worst for directional metrics only', () => {
    const enthalpy = table.find((row) => row.id === 'enthalpy')!
    const values = enthalpy.values as number[]
    expect(enthalpy.bestIndex).toBe(values.indexOf(Math.min(...values)))
    expect(enthalpy.worstIndex).toBe(values.indexOf(Math.max(...values)))

    const density = table.find((row) => row.id === 'density')!
    expect(density.bestIndex).toBeNull()
    expect(density.worstIndex).toBeNull()
  })
})
