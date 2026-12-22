import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { elementsBySymbol } from '../data/elements'
import ScenePreview from './ScenePreview'
import { shellCounts } from './shells'

describe('shellCounts', () => {
  it('expands noble-gas cores into shell occupancies', () => {
    expect(shellCounts(elementsBySymbol.get('H')!)).toEqual([1])
    expect(shellCounts(elementsBySymbol.get('O')!)).toEqual([2, 6])
    expect(shellCounts(elementsBySymbol.get('Fe')!)).toEqual([2, 8, 14, 2])
  })

  it('adds up to the atomic number', () => {
    for (const element of elementsBySymbol.values()) {
      const total = shellCounts(element).reduce((sum, count) => sum + count, 0)
      expect(total, element.symbol).toBe(element.atomicNumber)
    }
  })
})

describe('ScenePreview', () => {
  it('falls back to the 2D shell view when WebGL is unavailable', () => {
    render(<ScenePreview element={elementsBySymbol.get('H') ?? null} />)
    expect(screen.getByText(/2D shell preview/i)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Hydrogen: 2D shell diagram/i })).toBeInTheDocument()
  })
})
