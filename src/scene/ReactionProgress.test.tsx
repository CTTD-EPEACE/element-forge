import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import ReactionProgress from './ReactionProgress'

const evaluation = evaluateMix({
  entries: [
    { symbol: 'H', count: 2 },
    { symbol: 'O', count: 2 },
  ],
})

describe('ReactionProgress', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows the energy path, stage readouts and controls', () => {
    render(<ReactionProgress evaluation={evaluation} />)
    expect(screen.getByRole('img', { name: /Energy path/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play progress' })).toBeInTheDocument()
    expect(screen.getByLabelText('Reaction timeline')).toBeInTheDocument()
    expect(screen.getByText(/Reactants: energy 0 kJ\/mol/)).toBeInTheDocument()
  })

  it('shows interval values on the axes', () => {
    render(<ReactionProgress evaluation={evaluation} />)
    for (const label of ['0%', '25%', '50%', '75%', '100%']) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
    expect(screen.getByText('kJ/mol')).toBeInTheDocument()
  })

  it('steps to a stage', () => {
    render(<ReactionProgress evaluation={evaluation} />)
    fireEvent.click(screen.getByRole('button', { name: 'Transition state' }))
    expect(screen.getByText(/Transition state: energy/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Products' }))
    expect(screen.getByText(/Products: energy/)).toBeInTheDocument()
  })

  it('respects reduced motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    render(<ReactionProgress evaluation={evaluation} />)
    expect(screen.getByText(/Reduced motion/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play progress' })).toBeDisabled()
  })
})
