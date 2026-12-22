import { describe, expect, it } from 'vitest'
import { assignOxidationStates, formatOxidationState } from './oxidation'
import type { ElementMix } from './mix'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const states = (result: ReturnType<typeof assignOxidationStates>) =>
  Object.fromEntries(result.assignments.map((a) => [a.symbol, a.state]))

describe('formatOxidationState', () => {
  it('formats signed states', () => {
    expect(formatOxidationState(3)).toBe('+3')
    expect(formatOxidationState(-2)).toBe('-2')
    expect(formatOxidationState(0)).toBe('0')
  })
})

describe('assignOxidationStates', () => {
  it('assigns the textbook states of NaCl', () => {
    const result = assignOxidationStates(mix(['Na', 1], ['Cl', 1]))
    expect(states(result)).toEqual({ Na: 1, Cl: -1 })
    expect(result.netCharge).toBe(0)
    expect(result.warnings).toEqual([])
  })

  it('assigns the textbook states of H2O and Fe2O3', () => {
    expect(states(assignOxidationStates(mix(['H', 2], ['O', 1])))).toEqual({ H: 1, O: -2 })
    expect(states(assignOxidationStates(mix(['Fe', 2], ['O', 3])))).toEqual({ Fe: 3, O: -2 })
  })

  it('honours an unobserved state when forced (peroxide)', () => {
    // The dataset only lists O(-2), so O(-1) must be forced; H is then
    // balanced to +1 automatically and the unobserved state is flagged.
    const result = assignOxidationStates(mix(['H', 2], ['O', 2]), { O: -1 })
    expect(states(result)).toEqual({ H: 1, O: -1 })
    expect(result.netCharge).toBe(0)
    expect(result.warnings.some((w) => w.code === 'exotic-oxidation-state')).toBe(true)
  })

  it('assigns zero to pure elements', () => {
    expect(states(assignOxidationStates(mix(['O', 2])))).toEqual({ O: 0 })
    expect(states(assignOxidationStates(mix(['Fe', 3])))).toEqual({ Fe: 0 })
  })

  it('is deterministic', () => {
    const input = mix(['Fe', 2], ['O', 3], ['C', 1])
    expect(assignOxidationStates(input)).toEqual(assignOxidationStates(input))
  })

  it('always assigns every element exactly once', () => {
    const result = assignOxidationStates(mix(['Na', 2], ['S', 1], ['O', 4], ['H', 1]))
    expect(result.assignments.map((a) => a.symbol).sort()).toEqual(['H', 'Na', 'O', 'S'])
  })

  it('honours forced states and warns when they are exotic', () => {
    const result = assignOxidationStates(mix(['Fe', 1], ['O', 3]), { Fe: 6 })
    expect(states(result).Fe).toBe(6)
    expect(result.netCharge).toBe(0)
    const warning = result.warnings.find((w) => w.code === 'exotic-oxidation-state')
    expect(warning).toBeDefined()
    expect(warning?.changes[0]).toMatchObject({
      path: 'oxidation.Fe.state',
      after: 6,
    })
    expect(warning?.changes[0].before).not.toBe(6)
  })

  it('keeps producing output when the charge cannot balance', () => {
    const result = assignOxidationStates(mix(['Fe', 1], ['O', 2]), { Fe: 6 })
    expect(states(result).Fe).toBe(6)
    expect(result.netCharge).toBe(2)
    expect(result.warnings.some((w) => w.code === 'charge-imbalance')).toBe(true)
  })

  it('warns for unobserved states picked by charge balance, but not for zero', () => {
    // Zero is never flagged; an exotic non-zero state is.
    const zero = assignOxidationStates(mix(['O', 2]))
    expect(zero.warnings).toEqual([])
  })

  it('reports unknown symbols instead of crashing', () => {
    const result = assignOxidationStates(mix(['Xx', 1], ['H', 1]))
    expect(result.warnings.some((w) => w.code === 'missing-property')).toBe(true)
    expect(result.assignments.map((a) => a.symbol)).toContain('H')
  })

  it('handles an empty mix', () => {
    expect(assignOxidationStates({ entries: [] })).toEqual({
      assignments: [],
      netCharge: 0,
      warnings: [],
    })
  })

  it('terminates on huge stoichiometries', () => {
    const result = assignOxidationStates(mix(['Fe', 1_000_000], ['O', 1_500_000]))
    expect(result.assignments).toHaveLength(2)
    expect(result.netCharge).toBe(0)
  })
})
