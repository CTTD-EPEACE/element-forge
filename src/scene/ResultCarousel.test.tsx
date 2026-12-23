import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import { rankResults } from '../engine/ranking'
import ResultCarousel from './ResultCarousel'

const ranked = rankResults(
  [
    evaluateMix({ entries: [{ symbol: 'H', count: 2 }, { symbol: 'O', count: 1 }] }),
    evaluateMix({ entries: [{ symbol: 'Na', count: 1 }, { symbol: 'Cl', count: 1 }] }),
    evaluateMix({ entries: [{ symbol: 'Fe', count: 1 }] }),
    evaluateMix({ entries: [{ symbol: 'C', count: 1 }, { symbol: 'H', count: 4 }] }),
    evaluateMix({ entries: [{ symbol: 'He', count: 1 }] }),
    evaluateMix({ entries: [{ symbol: 'Si', count: 1 }, { symbol: 'O', count: 2 }] }),
  ],
  { seed: 3 },
)

const mounted = () =>
  screen
    .queryAllByTestId(/^mini-scene-/)
    .map((node) => Number(node.getAttribute('data-testid')!.replace('mini-scene-', '')))
    .sort((a, b) => a - b)

describe('ResultCarousel', () => {
  it('mounts only the window around the active result', () => {
    render(<ResultCarousel results={ranked} radius={1} />)
    expect(mounted()).toEqual([0, 1])
    expect(screen.queryByTestId('mini-scene-2')).not.toBeInTheDocument()
  })

  it('moves the window with the keyboard and unmounts what left it', () => {
    render(<ResultCarousel results={ranked} radius={1} />)
    const listbox = screen.getByRole('listbox', { name: 'Ranked results' })

    fireEvent.keyDown(listbox, { key: 'ArrowRight' })
    expect(mounted()).toEqual([0, 1, 2])

    fireEvent.keyDown(listbox, { key: 'ArrowRight' })
    expect(mounted()).toEqual([1, 2, 3])
    expect(screen.queryByTestId('mini-scene-0')).not.toBeInTheDocument()

    fireEvent.keyDown(listbox, { key: 'End' })
    expect(mounted()).toEqual([4, 5])

    fireEvent.keyDown(listbox, { key: 'Home' })
    expect(mounted()).toEqual([0, 1])
  })

  it('keeps the active option selected and expands it', () => {
    render(<ResultCarousel results={ranked} radius={1} />)
    const listbox = screen.getByRole('listbox', { name: 'Ranked results' })
    fireEvent.keyDown(listbox, { key: 'ArrowRight' })

    expect(screen.getByTestId('mini-scene-1')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('mini-scene-0')).toHaveAttribute('aria-selected', 'false')
    expect(listbox).toHaveAttribute('aria-activedescendant', 'carousel-item-1')
    expect(screen.getByText(`#${ranked[1].rank} ${ranked[1].formula}`)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Why this result ranks here' })).toBeInTheDocument()
  })

  it('toggles the shared-camera option', () => {
    render(<ResultCarousel results={ranked} radius={1} />)
    const checkbox = screen.getByRole('checkbox', { name: /shared camera/i })
    expect(checkbox).toBeChecked()
    fireEvent.click(checkbox)
    expect(checkbox).not.toBeChecked()
  })

  it('handles an empty result list', () => {
    render(<ResultCarousel results={[]} />)
    expect(screen.getByText(/No ranked results yet/)).toBeInTheDocument()
  })
})
