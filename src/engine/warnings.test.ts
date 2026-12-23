import { describe, expect, it } from 'vitest'
import type { EngineWarning } from './types'
import { countWarnings, groupWarnings, warnedAtoms } from './warnings'

const warning = (overrides: Partial<EngineWarning>): EngineWarning => ({
  code: 'missing-property',
  severity: 'info',
  title: 'Title',
  message: 'Message',
  why: 'Why',
  changes: [],
  ...overrides,
})

describe('groupWarnings', () => {
  it('dedupes by code, keeps the worst severity and unions atoms', () => {
    const groups = groupWarnings([
      warning({ code: 'missing-property', severity: 'info', message: 'a', atoms: ['H'] }),
      warning({ code: 'missing-property', severity: 'caution', message: 'b', atoms: ['O', 'H'] }),
      warning({ code: 'exotic-oxidation-state', severity: 'exotic', message: 'c', atoms: ['Cl'] }),
    ])

    expect(groups).toHaveLength(2)
    // Sorted by severity: exotic first.
    expect(groups[0].code).toBe('exotic-oxidation-state')

    const missing = groups.find((group) => group.code === 'missing-property')!
    expect(missing.count).toBe(2)
    expect(missing.severity).toBe('caution')
    expect(missing.atoms).toEqual(['H', 'O'])
    expect(missing.messages).toEqual(['a', 'b'])
  })

  it('returns an empty list for no warnings', () => {
    expect(groupWarnings([])).toEqual([])
  })
})

describe('countWarnings', () => {
  it('counts per severity', () => {
    expect(
      countWarnings([
        warning({ severity: 'exotic' }),
        warning({ severity: 'caution' }),
        warning({ severity: 'caution' }),
      ]),
    ).toEqual({ info: 0, caution: 2, exotic: 1 })
  })
})

describe('warnedAtoms', () => {
  it('collects unique symbols, sorted', () => {
    expect(
      warnedAtoms([
        warning({ atoms: ['O', 'H'] }),
        warning({ atoms: ['H', 'Cl'] }),
        warning({}),
      ]),
    ).toEqual(['Cl', 'H', 'O'])
  })
})
