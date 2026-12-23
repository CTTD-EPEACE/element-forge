import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import { elementFactorHeatmap, heatColor } from './heatmapData'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

describe('elementFactorHeatmap', () => {
  it('builds one row per element and one column per factor', () => {
    const data = elementFactorHeatmap(evaluateMix(mix(['H', 2], ['O', 1])))
    expect(data.rows.map((row) => row.id)).toEqual(['H', 'O'])
    expect(data.columns).toHaveLength(5)
    expect(data.values).toHaveLength(2)
    for (const row of data.values) {
      expect(row).toHaveLength(5)
      for (const value of row) {
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThanOrEqual(1)
      }
    }
  })

  it('scores synthetic elements low on conditions', () => {
    const data = elementFactorHeatmap(evaluateMix(mix(['Ts', 1])))
    const conditions = data.values[0][data.columns.findIndex((column) => column.id === 'conditions')]
    expect(conditions).toBeLessThan(0.2)
  })
})

describe('heatColor', () => {
  it('is a valid hex and steps through the scale', () => {
    expect(heatColor(0)).toMatch(/^#[0-9a-f]{6}$/)
    expect(heatColor(0)).not.toBe(heatColor(0.5))
    expect(heatColor(0.5)).not.toBe(heatColor(1))
    expect(heatColor(-1)).toBe(heatColor(0))
    expect(heatColor(2)).toBe(heatColor(1))
  })
})
