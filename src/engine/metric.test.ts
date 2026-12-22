import { describe, expect, it } from 'vitest'
import {
  categorical,
  compareConfidence,
  formatMetric,
  isKnown,
  metric,
  unknownMetric,
  worstConfidence,
} from './metric'

describe('worstConfidence', () => {
  it('keeps the least trustworthy label', () => {
    expect(worstConfidence('measured', 'derived')).toBe('derived')
    expect(worstConfidence('derived', 'speculative')).toBe('speculative')
    expect(worstConfidence('interpolated', 'unknown')).toBe('unknown')
  })

  it('is order-independent and handles a single value', () => {
    expect(worstConfidence('speculative', 'measured')).toBe(
      worstConfidence('measured', 'speculative'),
    )
    expect(worstConfidence('measured')).toBe('measured')
  })

  it('returns unknown for no input', () => {
    expect(worstConfidence()).toBe('unknown')
  })
})

describe('compareConfidence', () => {
  it('sorts best first', () => {
    const sorted = (['unknown', 'measured', 'speculative', 'derived'] as const)
      .slice()
      .sort(compareConfidence)
    expect(sorted).toEqual(['measured', 'derived', 'speculative', 'unknown'])
  })
})

describe('metric', () => {
  it('keeps value, unit, confidence and source', () => {
    const m = metric(55.845, 'u', 'measured', 'CIAAW 2021')
    expect(m).toEqual({
      value: 55.845,
      unit: 'u',
      confidence: 'measured',
      source: 'CIAAW 2021',
      note: undefined,
    })
  })

  it('downgrades null values to unknown', () => {
    const m = metric(null, 'pm', 'measured', 'covalent radius')
    expect(m.value).toBeNull()
    expect(m.confidence).toBe('unknown')
  })

  it('never turns null into zero', () => {
    expect(metric(null, 'eV', 'derived', 'x').value).not.toBe(0)
  })
})

describe('unknownMetric', () => {
  it('has no value and unknown confidence', () => {
    expect(unknownMetric('K', 'melting point', 'not in dataset')).toEqual({
      value: null,
      unit: 'K',
      confidence: 'unknown',
      source: 'melting point',
      note: 'not in dataset',
    })
  })
})

describe('categorical', () => {
  it('wraps a string value with provenance', () => {
    expect(categorical('ionic', 'derived', 'ΔEN rule')).toMatchObject({
      value: 'ionic',
      confidence: 'derived',
      source: 'ΔEN rule',
    })
  })
})

describe('formatMetric', () => {
  it('prints numbers, integers and unknowns', () => {
    expect(formatMetric(metric(55.8452, 'u', 'measured', 'CIAAW'))).toBe('55.85 u')
    expect(formatMetric(metric(4, '', 'derived', 'count'))).toBe('4')
    expect(formatMetric(unknownMetric('eV', 'x'))).toBe('unknown')
  })
})

describe('isKnown', () => {
  it('narrows only metrics with a value', () => {
    expect(isKnown(metric(1, 'eV', 'derived', 'x'))).toBe(true)
    expect(isKnown(unknownMetric('eV', 'x'))).toBe(false)
  })
})
