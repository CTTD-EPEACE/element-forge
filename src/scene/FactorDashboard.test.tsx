import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import FactorDashboard from './FactorDashboard'

const evaluation = evaluateMix({
  entries: [
    { symbol: 'H', count: 2 },
    { symbol: 'O', count: 1 },
  ],
})

describe('FactorDashboard', () => {
  it('lets the researcher change a factor and resets it', () => {
    render(<FactorDashboard evaluation={evaluation} />)
    const status = () =>
      screen.getByRole('status', { name: 'Tuned factor score' }).textContent
    const before = status()

    fireEvent.change(screen.getByLabelText('Safety value'), { target: { value: '0' } })
    expect(status()).not.toBe(before)
    expect(screen.getByText(/\(tuned\)/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(status()).toBe(before)
  })

  it('shows the exact flip threshold for the limiting factor', () => {
    render(<FactorDashboard evaluation={evaluation} />)
    expect(screen.getByText(/(Falls if|Succeeds once|Stays succeeding|cannot change|must reach)/)).toBeInTheDocument()
  })
})
