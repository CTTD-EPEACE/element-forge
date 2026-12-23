import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import FormationPlayer from './FormationPlayer'
import { buildSceneGraph } from './graph'

const graph = buildSceneGraph(
  evaluateMix({
    entries: [
      { symbol: 'H', count: 2 },
      { symbol: 'O', count: 1 },
    ],
  }),
)

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }))
}

describe('FormationPlayer', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('respects prefers-reduced-motion with a static final state', () => {
    stubMatchMedia(true)
    render(<FormationPlayer graph={graph} enthalpyKjMol={-100} />)
    expect((screen.getByLabelText('Formation timeline') as HTMLInputElement).value).toBe('1')
    expect(screen.getByText(/reduced motion/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play formation' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Replay formation' })).toBeInTheDocument()
  })

  it('plays by default and shows the synchronized metrics', () => {
    stubMatchMedia(false)
    render(<FormationPlayer graph={graph} enthalpyKjMol={100} />)
    expect(screen.getByRole('button', { name: 'Pause formation' })).toBeInTheDocument()
    expect(screen.getByText(/bonds 0\/2/)).toBeInTheDocument()
    expect(screen.getAllByText(/endothermic/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/ΔH 100.0 kJ\/mol/).length).toBeGreaterThan(0)
  })
})
