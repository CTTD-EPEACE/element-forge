import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import CompareTray from './CompareTray'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const water = evaluateMix(mix(['H', 2], ['O', 1]))
const salt = evaluateMix(mix(['Na', 1], ['Cl', 1]))
const iron = evaluateMix(mix(['Fe', 1]))

describe('CompareTray', () => {
  it('shows a hint when nothing is pinned', () => {
    render(<CompareTray pins={[]} onRemove={() => {}} onMove={() => {}} />)
    expect(screen.getByText(/Pin 2-4 results/)).toBeInTheDocument()
  })

  it('lists pins and exposes keyboard-operable controls', () => {
    const onRemove = vi.fn()
    const onMove = vi.fn()
    render(<CompareTray pins={[water, salt, iron]} onRemove={onRemove} onMove={onMove} />)

    const list = screen.getByRole('list', { name: 'Pinned results' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)

    fireEvent.click(screen.getByRole('button', { name: `Move ${salt.formula} left` }))
    expect(onMove).toHaveBeenCalledWith(salt.runId, -1)

    fireEvent.click(screen.getByRole('button', { name: `Remove ${iron.formula}` }))
    expect(onRemove).toHaveBeenCalledWith(iron.runId)
  })

  it('renders the metric table with best / worst markers', () => {
    render(<CompareTray pins={[water, salt, iron]} onRemove={() => {}} onMove={() => {}} />)
    expect(screen.getByRole('table', { name: 'Metric comparison with per-pin deltas' })).toBeInTheDocument()
    expect(screen.getAllByText('best').length).toBeGreaterThan(0)
    expect(screen.getAllByText('worst').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/^Δ /).length).toBeGreaterThan(0)
  })

  it('toggles the synchronized camera', () => {
    render(<CompareTray pins={[water, salt]} onRemove={() => {}} onMove={() => {}} />)
    const checkbox = screen.getByRole('checkbox', { name: /synchronized camera/i })
    expect(checkbox).toBeChecked()
    fireEvent.click(checkbox)
    expect(checkbox).not.toBeChecked()
  })
})
