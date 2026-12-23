import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

describe('buildVerdict', () => {
  it('agrees on water', () => {
    const { verdict } = evaluateMix(mix(['H', 2], ['O', 1]))
    expect(verdict.mismatch).toBe(false)
    expect(verdict.narrative).toMatch(/^Virtual: .* Reality: /)
  })

  it('flags a mismatch for an exotic superheavy mix, with reasons', () => {
    const { verdict } = evaluateMix(mix(['U', 1], ['Ts', 1], ['Og', 1]))
    expect(verdict.mismatch).toBe(true)
    expect(verdict.reasons.length).toBeGreaterThan(0)
  })

  it('never reports a mismatch without a reason', () => {
    const inputs = [
      mix(['Fe', 1]),
      mix(['Na', 1], ['Cl', 1]),
      mix(['He', 1]),
      mix(['H', 2], ['O', 1]),
      mix(['C', 1], ['H', 4]),
      mix(['Au', 1]),
      mix(['U', 1]),
      mix(['Si', 1], ['O', 2]),
      mix(['Na', 1], ['H', 2], ['O', 1]),
      mix(['U', 1], ['Ts', 1], ['Og', 1]),
    ]
    for (const input of inputs) {
      const { verdict } = evaluateMix(input)
      if (verdict.mismatch) {
        expect(verdict.reasons.length, JSON.stringify(input.entries)).toBeGreaterThan(0)
      }
      expect(verdict.narrative.length).toBeGreaterThan(0)
    }
  })

  it('is included in the JSON export', () => {
    const evaluation = evaluateMix(mix(['Na', 1], ['Cl', 1]))
    const roundTripped = JSON.parse(JSON.stringify(evaluation))
    expect(roundTripped.verdict.narrative).toBe(evaluation.verdict.narrative)
    expect(roundTripped.reality.verdict.value).toBe(evaluation.reality.verdict.value)
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3])
    expect(evaluateMix(input).verdict).toEqual(evaluateMix(input).verdict)
  })
})
