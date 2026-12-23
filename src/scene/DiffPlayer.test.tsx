import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import DiffPlayer from './DiffPlayer'

const input = {
  entries: [
    { symbol: 'Fe', count: 1 },
    { symbol: 'O', count: 3 },
  ],
}
const before = evaluateMix(input)
const after = evaluateMix(input, { forcedOxidationStates: { Fe: 6 } })

describe('DiffPlayer', () => {
  it('lists the changes as a text alternative', () => {
    render(<DiffPlayer before={before} after={after} />)
    const list = screen.getByRole('list', { name: 'What changed and why (text alternative)' })
    expect(list.querySelectorAll('li').length).toBeGreaterThan(0)
    expect(screen.getByRole('img', { name: 'Before and after summary' })).toBeInTheDocument()
  })

  it('can be paused and stepped', () => {
    render(<DiffPlayer before={before} after={after} />)
    const list = screen.getByRole('list', { name: 'What changed and why (text alternative)' })
    expect(list.querySelector('[aria-current="step"]')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Next change' }))
    const items = list.querySelectorAll('li')
    expect(items[0]).toHaveAttribute('aria-current', 'step')

    fireEvent.click(screen.getByRole('button', { name: 'Next change' }))
    expect(items[1]).toHaveAttribute('aria-current', 'step')

    fireEvent.click(screen.getByRole('button', { name: 'Previous change' }))
    expect(items[0]).toHaveAttribute('aria-current', 'step')

    fireEvent.click(screen.getByRole('button', { name: 'Play diff' }))
    expect(screen.getByRole('button', { name: 'Pause diff' })).toBeInTheDocument()
  })

  it('says so when there is nothing to diff', () => {
    render(<DiffPlayer before={before} after={before} />)
    expect(screen.getByText(/No changes - the two runs are identical/)).toBeInTheDocument()
  })
})
