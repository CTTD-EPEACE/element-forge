import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import MatterStatePanel, { STATE_TEMPERATURES } from './MatterStatePanel'

const evaluation = evaluateMix({
  entries: [
    { symbol: 'Na', count: 1 },
    { symbol: 'Cl', count: 1 },
  ],
})

describe('MatterStatePanel', () => {
  it('shows the four states and marks the current one', () => {
    render(<MatterStatePanel evaluation={evaluation} />)
    const panel = screen.getByRole('region', { name: 'States of matter' })
    for (const label of ['solid', 'liquid', 'gas', 'plasma']) {
      expect(within(panel).getByRole('heading', { name: label })).toBeInTheDocument()
    }
    expect(within(panel).getByText('current')).toBeInTheDocument()
    expect(within(panel).getByText('Ionic lattice')).toBeInTheDocument()
    expect(within(panel).getByText('Molten salt (mobile ions)')).toBeInTheDocument()
  })

  it('applies a representative temperature for a state', () => {
    const onApply = vi.fn()
    render(<MatterStatePanel evaluation={evaluation} onApplyConditions={onApply} />)
    fireEvent.click(screen.getByRole('button', { name: `Apply ~${STATE_TEMPERATURES.liquid} K` }))
    expect(onApply).toHaveBeenCalledWith({ temperatureK: STATE_TEMPERATURES.liquid })
  })

  it('renders no temperature shortcuts without a handler', () => {
    render(<MatterStatePanel evaluation={evaluation} />)
    expect(screen.queryByRole('button', { name: /Apply ~/ })).not.toBeInTheDocument()
  })
})
