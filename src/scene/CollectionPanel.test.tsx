import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import CollectionPanel from './CollectionPanel'

const evaluation = evaluateMix({
  entries: [
    { symbol: 'Na', count: 1 },
    { symbol: 'Cl', count: 1 },
  ],
})

describe('CollectionPanel', () => {
  beforeEach(() => localStorage.clear())

  it('creates a collection, adds the current run and restores it', () => {
    const onRestore = vi.fn()
    render(
      <CollectionPanel
        manifest={evaluation.manifest}
        label={evaluation.formula}
        onRestore={onRestore}
      />,
    )
    expect(screen.getByText(/No collections yet/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('New collection name'), {
      target: { value: 'Battery research' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(screen.getByText('Battery research')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Add current run' }))
    expect(screen.getByText('1 run')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: `Restore ${evaluation.formula}` }))
    expect(onRestore).toHaveBeenCalledWith(evaluation.manifest)
  })

  it('deletes a collection', () => {
    render(
      <CollectionPanel
        manifest={evaluation.manifest}
        label={evaluation.formula}
        onRestore={() => {}}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    fireEvent.click(screen.getByRole('button', { name: /Delete/ }))
    expect(screen.getByText(/No collections yet/)).toBeInTheDocument()
  })

  it('offers export and import controls', () => {
    render(
      <CollectionPanel
        manifest={evaluation.manifest}
        label={evaluation.formula}
        onRestore={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: 'Export all' })).toBeDisabled()
    expect(screen.getByLabelText('Import collections file')).toBeInTheDocument()
  })
})
