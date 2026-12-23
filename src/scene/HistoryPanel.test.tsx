import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import { loadHistory } from '../engine/history'
import HistoryPanel from './HistoryPanel'

const evaluation = evaluateMix({
  entries: [
    { symbol: 'H', count: 2 },
    { symbol: 'O', count: 1 },
  ],
})

describe('HistoryPanel', () => {
  beforeEach(() => localStorage.clear())

  it('records, restores and survives a remount', () => {
    const onRestore = vi.fn()
    const { unmount } = render(<HistoryPanel evaluation={evaluation} onRestore={onRestore} />)
    expect(screen.getByText(/No runs recorded yet/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Record run' }))
    expect(screen.getByRole('list', { name: 'Recorded runs' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Restore/ }))
    expect(onRestore).toHaveBeenCalledWith(evaluation.manifest)

    // "Reload": unmount and mount again - the log comes back from localStorage.
    unmount()
    render(<HistoryPanel evaluation={evaluation} onRestore={onRestore} />)
    expect(
      screen.getByRole('list', { name: 'Recorded runs' }).querySelectorAll('li'),
    ).toHaveLength(1)
  })

  it('clears the log', () => {
    render(<HistoryPanel evaluation={evaluation} onRestore={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Record run' }))
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(screen.getByText(/No runs recorded yet/)).toBeInTheDocument()
    expect(loadHistory()).toEqual([])
  })
})
