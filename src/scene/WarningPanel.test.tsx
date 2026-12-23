import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import WarningBadges from './WarningBadges'
import WarningPanel from './WarningPanel'

describe('WarningPanel', () => {
  it('groups warnings, announces critical ones and keeps exotic results', () => {
    const evaluation = evaluateMix(
      { entries: [{ symbol: 'Cl', count: 1 }, { symbol: 'O', count: 2 }] },
      { forcedOxidationStates: { Cl: 3 } },
    )
    // Exotic states always render and are always warned.
    expect(evaluation.formula.length).toBeGreaterThan(0)
    expect(evaluation.warnings.some((warning) => warning.severity === 'exotic')).toBe(true)

    render(<WarningPanel warnings={evaluation.warnings} />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Grouped warnings' })
    expect(list.querySelectorAll('li').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Exotic/).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'Read the safety notes' })).toHaveAttribute(
      'href',
      '/docs/FAQ.html',
    )
  })

  it('offers severity filters', () => {
    const { warnings } = evaluateMix({ entries: [{ symbol: 'U', count: 1 }] })
    render(<WarningPanel warnings={warnings} />)
    expect(screen.getByRole('group', { name: 'Severity filters' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Caution \(/ })).toBeInTheDocument()
  })

  it('shows the empty state', () => {
    render(<WarningPanel warnings={[]} />)
    expect(screen.getByText(/No warnings at this severity/)).toBeInTheDocument()
  })
})

describe('WarningBadges', () => {
  it('summarises counts by severity', () => {
    const { warnings } = evaluateMix({ entries: [{ symbol: 'U', count: 1 }] })
    render(<WarningBadges warnings={warnings} />)
    expect(screen.getByRole('list', { name: 'Warning badges' })).toBeInTheDocument()
  })

  it('says so when there are none', () => {
    render(<WarningBadges warnings={[]} />)
    expect(screen.getByText('No warnings.')).toBeInTheDocument()
  })
})
