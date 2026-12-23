import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import VerdictPanel from './VerdictPanel'

describe('VerdictPanel', () => {
  it('shows both verdicts and the narrative', () => {
    const evaluation = evaluateMix({
      entries: [
        { symbol: 'H', count: 2 },
        { symbol: 'O', count: 1 },
      ],
    })
    render(<VerdictPanel evaluation={evaluation} />)

    expect(screen.getByRole('region', { name: 'Virtual vs reality verdict' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Virtual' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Reality' })).toBeInTheDocument()
    expect(screen.getByText(/^Virtual: .* Reality: /)).toBeInTheDocument()
    expect(screen.getByText(/Consistent/)).toBeInTheDocument()
  })

  it('lists concrete reasons when virtual and reality disagree', () => {
    const evaluation = evaluateMix({
      entries: [
        { symbol: 'U', count: 1 },
        { symbol: 'Ts', count: 1 },
        { symbol: 'Og', count: 1 },
      ],
    })
    render(<VerdictPanel evaluation={evaluation} />)

    expect(screen.getByText(/Mismatch/)).toBeInTheDocument()
    const reasons = screen.getByRole('list', { name: 'Reconciliation reasons' })
    expect(reasons).toBeInTheDocument()
    expect(reasons.querySelectorAll('li').length).toBeGreaterThan(0)
  })
})
