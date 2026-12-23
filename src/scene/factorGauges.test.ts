import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import {
  applyFactorOverrides,
  buildFactorGauges,
  FACTOR_IDS,
  flipThreshold,
  verdictFor,
  weightedFactorScore,
  type FactorGauge,
  type FactorId,
} from './factorGauges'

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

const gauge = (id: FactorId, value: number, weight: number): FactorGauge => ({
  id,
  label: id,
  value,
  weight,
  contribution: Number((value * weight).toFixed(3)),
  confidence: 'derived',
  detail: id,
  overridden: false,
  limiting: false,
})

describe('runtime factor tuning', () => {
  const base = [gauge('energy', 0.8, 0.5), gauge('safety', 0.2, 0.5)]

  it('recomputes score, verdict and the limiting factor with overrides', () => {
    expect(weightedFactorScore(base)).toBeCloseTo(0.5, 6)
    expect(verdictFor(weightedFactorScore(base))).toBe('succeeds')

    const tuned = applyFactorOverrides(base, { safety: 0 })
    expect(tuned.find((item) => item.id === 'safety')!.overridden).toBe(true)
    expect(weightedFactorScore(tuned)).toBeCloseTo(0.4, 6)
    expect(verdictFor(weightedFactorScore(tuned))).toBe('falls')
    expect(tuned.find((item) => item.limiting)!.id).toBe('safety')
  })

  it('finds the exact flip threshold', () => {
    expect(flipThreshold(base, 'safety')).toBeCloseTo(0.2, 6)
    expect(flipThreshold(base, 'energy')).toBeCloseTo(0.8, 6)

    const hopeless = [gauge('energy', 0.1, 0.9), gauge('safety', 0.1, 0.1)]
    expect(flipThreshold(hopeless, 'safety')).toBeNull()
  })

  it('clamps out-of-range overrides', () => {
    const tuned = applyFactorOverrides(base, { energy: 5 })
    expect(tuned.find((item) => item.id === 'energy')!.value).toBe(1)
  })
})
