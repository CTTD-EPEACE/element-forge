import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import LatticePreview from './LatticePreview'

describe('LatticePreview', () => {
  it('falls back to a text preview without WebGL', () => {
    render(<LatticePreview lattice="bcc" symbols={['Fe']} />)
    const fallback = screen.getByRole('img', { name: /2D lattice summary/i })
    expect(within(fallback).getByText(/Body-centred cubic/i)).toBeInTheDocument()
    expect(within(fallback).getByText(/Fe: 9 sites/)).toBeInTheDocument()
  })

  it('offers camera presets, a cell toggle and a palette switch', () => {
    render(<LatticePreview lattice="fcc" symbols={['Cu']} />)
    expect(screen.getByRole('button', { name: 'Front' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Isometric' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('checkbox', { name: /unit cell/i })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Colour-blind safe' })).toBeInTheDocument()
  })
})
