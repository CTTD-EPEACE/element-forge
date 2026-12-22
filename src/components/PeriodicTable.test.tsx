import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import PeriodicTable from './PeriodicTable'

describe('PeriodicTable', () => {
  it('renders all 118 elements', () => {
    render(<PeriodicTable />)
    expect(screen.getAllByRole('button')).toHaveLength(118)
  })

  it('moves focus with arrow keys across the grid', () => {
    render(<PeriodicTable />)
    const hydrogen = screen.getByRole('button', { name: /Hydrogen/ })
    hydrogen.focus()

    fireEvent.keyDown(hydrogen, { key: 'ArrowRight' })
    const helium = screen.getByRole('button', { name: /Helium/ })
    expect(document.activeElement).toBe(helium)

    fireEvent.keyDown(helium, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Neon/ }))

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Fluorine/ }))
  })

  it('calls onSelect when a tile is clicked', () => {
    const onSelect = vi.fn()
    render(<PeriodicTable onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: /Iron/ }))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ symbol: 'Fe' }))
  })

  it('adds a picked element with Space then Enter', () => {
    const onAdd = vi.fn()
    render(<PeriodicTable onAdd={onAdd} />)
    const hydrogen = screen.getByRole('button', { name: /Hydrogen/ })
    hydrogen.focus()
    fireEvent.keyDown(hydrogen, { key: ' ' })
    fireEvent.keyDown(hydrogen, { key: 'Enter' })
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ symbol: 'H' }))
  })
})
