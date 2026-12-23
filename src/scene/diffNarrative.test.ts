import { describe, expect, it } from 'vitest'
import { diffEvaluations } from '../engine/diff'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import { buildDiffNarrative, directionColor, directionGlyph } from './diffNarrative'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const scenario = () => {
  const input = mix(['Fe', 1], ['O', 3])
  const before = evaluateMix(input)
  const after = evaluateMix(input, { forcedOxidationStates: { Fe: 6 } })
  return diffEvaluations(before, after)
}

describe('buildDiffNarrative', () => {
  it('explains every reported change', () => {
    const diff = scenario()
    const narrative = buildDiffNarrative(diff)
    expect(narrative).toHaveLength(
      diff.metrics.length + diff.bonds.length + diff.oxidation.length + diff.warnings.length,
    )
    for (const entry of narrative) {
      expect(entry.text.length).toBeGreaterThan(0)
      expect(entry.before.length).toBeGreaterThan(0)
      expect(entry.after.length).toBeGreaterThan(0)
      expect(entry.confidence).toBeDefined()
    }
  })

  it('encodes direction with both a glyph and a colour', () => {
    const narrative = buildDiffNarrative(scenario())
    const increase = narrative.find((entry) => entry.direction === 'increase')
    expect(increase).toBeDefined()
    expect(directionGlyph(increase!.direction)).toBe('▲')

    const other = narrative.find((entry) => entry.direction !== increase!.direction)
    if (other) {
      expect(directionGlyph(other.direction)).not.toBe(directionGlyph(increase!.direction))
      expect(directionColor(other.direction)).not.toBe(directionColor(increase!.direction))
    }
  })

  it('is empty for an empty diff', () => {
    const input = mix(['H', 2], ['O', 1])
    expect(buildDiffNarrative(diffEvaluations(evaluateMix(input), evaluateMix(input)))).toEqual([])
  })
})
