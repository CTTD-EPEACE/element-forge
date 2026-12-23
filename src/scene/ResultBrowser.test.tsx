import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { buildResultSet } from '../engine/resultSet'
import ResultBrowser from './ResultBrowser'

const results = buildResultSet({ pool: ['H', 'O', 'Na', 'Cl'], count: 12, seed: 5 })

const listbox = () => screen.getByRole('listbox', { name: 'Results' })

describe('ResultBrowser', () => {
  it('shows the counts and virtualized rows', () => {
    render(<ResultBrowser results={results} onSelect={() => {}} />)
    expect(screen.getByText('12 of 12 results')).toBeInTheDocument()
    const options = within(listbox()).getAllByRole('option')
    expect(options.length).toBeGreaterThan(0)
    expect(options.length).toBeLessThanOrEqual(12)
  })

  it('filters and resets cleanly', () => {
    render(<ResultBrowser results={results} onSelect={() => {}} />)
    fireEvent.change(screen.getByLabelText('Search results'), { target: { value: 'zzzz' } })
    expect(screen.getByText('No results match the filters.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(screen.getByText('12 of 12 results')).toBeInTheDocument()
  })

  it('selects a result by click and by keyboard', () => {
    const onSelect = vi.fn()
    render(<ResultBrowser results={results} onSelect={onSelect} />)

    fireEvent.click(within(listbox()).getAllByRole('option')[0])
    expect(onSelect).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(listbox(), { key: 'ArrowDown' })
    expect(onSelect).toHaveBeenCalledTimes(2)
  })
})
