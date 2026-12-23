import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import { buildFactorGauges, FACTOR_IDS } from './factorGauges'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const gauges = (input: ElementMix) => buildFactorGauges(evaluateMix(input))

describe('buildFactorGauges', () => {
  it('returns five weighted gauges with exactly one limiting factor', () => {
    const result = gauges(mix(['H', 2], ['O', 1]))
    expect(result.map((gauge) => gauge.id)).toEqual([...FACTOR_IDS])
    expect(result.reduce((sum, gauge) => sum + gauge.weight, 0)).toBeCloseTo(1, 6)
    expect(result.filter((gauge) => gauge.limiting)).toHaveLength(1)

    for (const gauge of result) {
      expect(gauge.value).toBeGreaterThanOrEqual(0)
      expect(gauge.value).toBeLessThanOrEqual(1)
      expect(gauge.contribution).toBeCloseTo(gauge.weight * gauge.value, 3)
      expect(gauge.confidence).toBeDefined()
      expect(gauge.detail.length).toBeGreaterThan(0)
    }
  })

  it('scores a violent mix lower on safety than an inert gas', () => {
    const violent = gauges(mix(['Na', 1], ['H', 2], ['O', 1]))
    const inert = gauges(mix(['He', 1]))
    const safety = (list: ReturnType<typeof gauges>) =>
      list.find((gauge) => gauge.id === 'safety')!.value
    expect(safety(violent)).toBeLessThan(safety(inert))
  })

  it('takes values from the engine metrics, not constants', () => {
    const water = gauges(mix(['H', 2], ['O', 1]))
    const gold = gauges(mix(['Au', 1]))
    const resources = (list: ReturnType<typeof gauges>) =>
      list.find((gauge) => gauge.id === 'resources')!.value
    expect(resources(gold)).toBeLessThan(resources(water))
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3])
    expect(gauges(input)).toEqual(gauges(input))
  })
})
