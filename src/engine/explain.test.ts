import { describe, expect, it } from 'vitest'
import { diffEvaluations } from './diff'
import { evaluateMix } from './evaluate'
import { buildExplanations, explainDiff, explainMetric, explainWarning, groupExplanations } from './explain'
import type { EngineWarning, Explanation, WarningCode, WarningSeverity } from './types'
import { WARNING_CODES } from './types'

const warning = (code: WarningCode, severity: WarningSeverity = 'info'): EngineWarning => ({
  code,
  severity,
  title: `${code} title`,
  message: `${code} happened.`,
  why: 'A rule fired.',
  changes: [],
})

describe('explainWarning', () => {
  it('has a non-empty template for every warning code', () => {
    for (const code of WARNING_CODES) {
      const explanation = explainWarning(warning(code))
      expect(explanation.text.trim().length, code).toBeGreaterThan(0)
      expect(explanation.id).toContain(code)
      expect(explanation.category).toBeDefined()
      expect(explanation.source).toBe(code)
    }
  })

  it('hedges speculative warnings and states plain facts plainly', () => {
    const exotic = explainWarning(warning('exotic-oxidation-state', 'exotic'))
    expect(exotic.hedged).toBe(true)
    expect(exotic.confidence).toBe('speculative')

    const info = explainWarning(warning('radioactive-input', 'info'))
    expect(info.hedged).toBe(false)
    expect(info.confidence).toBe('derived')
  })
})

describe('explainMetric', () => {
  it('fills the value, unit and source', () => {
    const explanation = explainMetric(
      'density',
      'Density',
      { value: 2.16, unit: 'g/cm³', confidence: 'interpolated', source: 'molar volume' },
      'material',
    )!
    expect(explanation.text).toContain('2.16')
    expect(explanation.text).toContain('g/cm³')
    expect(explanation.text).toContain('molar volume')
    expect(explanation.hedged).toBe(true)
  })

  it('returns null for unknown values', () => {
    expect(
      explainMetric(
        'x',
        'X',
        { value: null, unit: '', confidence: 'unknown', source: 'none' },
        'general',
      ),
    ).toBeNull()
  })
})

describe('explainDiff', () => {
  it('explains every diff entry', () => {
    const input = { entries: [{ symbol: 'Fe', count: 1 }, { symbol: 'O', count: 3 }] }
    const diff = diffEvaluations(
      evaluateMix(input),
      evaluateMix(input, { forcedOxidationStates: { Fe: 6 } }),
    )
    const explanations = explainDiff(diff)
    expect(explanations).toHaveLength(
      diff.metrics.length + diff.bonds.length + diff.oxidation.length + diff.warnings.length,
    )
    for (const explanation of explanations) {
      expect(explanation.text.trim().length).toBeGreaterThan(0)
    }
  })
})

describe('groupExplanations', () => {
  it('is deterministic: fixed category order, sorted ids', () => {
    const make = (id: string, category: Explanation['category']): Explanation => ({
      id,
      category,
      text: id,
      confidence: 'derived',
      source: 'test',
      hedged: false,
    })
    const groups = groupExplanations([
      make('b', 'safety'),
      make('a', 'bonding'),
      make('a2', 'safety'),
    ])
    expect(groups.map((group) => group.category)).toEqual(['bonding', 'safety'])
    expect(groups[1].explanations.map((explanation) => explanation.id)).toEqual(['a2', 'b'])
  })
})

describe('buildExplanations', () => {
  it('collects warnings, rules and metrics in id order', () => {
    const evaluation = evaluateMix({
      entries: [
        { symbol: 'Na', count: 1 },
        { symbol: 'Cl', count: 1 },
      ],
    })
    const explanations = buildExplanations({
      warnings: evaluation.warnings,
      materialRules: evaluation.material.rules,
      metrics: [
        {
          id: 'gibbs',
          label: 'Gibbs energy',
          metric: evaluation.thermodynamics.metrics.gibbsKjMol,
          category: 'thermodynamics',
        },
      ],
    })
    const ids = explanations.map((explanation) => explanation.id)
    expect(ids).toEqual([...ids].sort())
    expect(explanations.length).toBeGreaterThan(0)
    for (const explanation of explanations) {
      expect(explanation.text.trim().length).toBeGreaterThan(0)
    }
  })
})
