import { describe, expect, it } from 'vitest'
import { diffEvaluations } from './diff'
import { evaluateMix } from './evaluate'
import type { ElementMix } from './mix'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

describe('diffEvaluations', () => {
  it('is empty for identical runs', () => {
    const input = mix(['Fe', 2], ['O', 3])
    const diff = diffEvaluations(evaluateMix(input), evaluateMix(input))
    expect(diff.empty).toBe(true)
    expect(diff.metrics).toEqual([])
    expect(diff.bonds).toEqual([])
    expect(diff.oxidation).toEqual([])
    expect(diff.warnings).toEqual([])
    expect(diff.summary).toEqual([])
  })

  it('reports only changes caused by the modification', () => {
    const input = mix(['Fe', 1], ['O', 3])
    const before = evaluateMix(input)
    const after = evaluateMix(input, { forcedOxidationStates: { Fe: 6 } })
    const diff = diffEvaluations(before, after)

    expect(diff.empty).toBe(false)
    expect(diff.oxidation).toContainEqual({
      symbol: 'Fe',
      before: before.oxidation.assignments.find((assignment) => assignment.symbol === 'Fe')?.state ?? null,
      after: 6,
    })
    for (const delta of diff.metrics) expect(delta.before).not.toBe(delta.after)
    for (const warning of diff.warnings) {
      expect(['added', 'removed']).toContain(warning.change)
    }
    expect(diff.warnings.some((warning) => warning.change === 'added')).toBe(true)
  })

  it('keeps units and confidence on metric deltas', () => {
    const input = mix(['H', 2], ['O', 1])
    const diff = diffEvaluations(
      evaluateMix(input),
      evaluateMix(input, { forcedOxidationStates: { O: -1 } }),
    )
    const enthalpy = diff.metrics.find((metric) => metric.path === 'thermodynamics.enthalpyKjMol')
    expect(enthalpy).toBeDefined()
    expect(enthalpy?.unit).toBe('kJ/mol')
    expect(enthalpy?.confidence).toBeDefined()
    expect(typeof enthalpy?.delta).toBe('number')
  })

  it('detects added, removed and changed bonds', () => {
    const diff = diffEvaluations(
      evaluateMix(mix(['H', 2], ['O', 1])),
      evaluateMix(mix(['H', 2], ['O', 2])),
    )
    expect(diff.bonds.some((bond) => bond.pair.join('') === 'OO' && bond.change === 'added')).toBe(
      true,
    )
    expect(diff.bonds.length).toBeGreaterThan(0)
  })

  it('summarises the changes in plain language', () => {
    const input = mix(['Na', 1], ['Cl', 1])
    const diff = diffEvaluations(
      evaluateMix(input),
      evaluateMix(input, { forcedOxidationStates: { Na: 3 } }),
    )
    expect(diff.summary.length).toBeGreaterThan(0)
    expect(diff.summary.some((line) => line.includes('Na oxidation state'))).toBe(true)
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3])
    const run = () =>
      diffEvaluations(
        evaluateMix(input),
        evaluateMix(input, { forcedOxidationStates: { Fe: 6 } }),
      )
    expect(run()).toEqual(run())
  })
})
