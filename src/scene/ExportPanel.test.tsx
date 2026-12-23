import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import { permalinkHash } from '../engine/export'
import ExportPanel from './ExportPanel'

const evaluation = evaluateMix({
  entries: [
    { symbol: 'Na', count: 1 },
    { symbol: 'Cl', count: 1 },
  ],
})

describe('ExportPanel', () => {
  it('shows the run id and versions', () => {
    render(<ExportPanel evaluation={evaluation} onRestore={() => {}} />)
    expect(screen.getByText(new RegExp(`run ${evaluation.runId}`))).toBeInTheDocument()
    expect(screen.getByText(/dataset/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Capture PNG' })).toBeInTheDocument()
  })

  it('generates a permalink and restores it', async () => {
    const onRestore = vi.fn()
    render(<ExportPanel evaluation={evaluation} onRestore={onRestore} />)

    fireEvent.click(screen.getByRole('button', { name: 'Generate permalink' }))
    const hash = await permalinkHash(evaluation.manifest)
    const input = await screen.findByLabelText('Permalink')
    expect((input as HTMLInputElement).value).toBe(hash)

    fireEvent.change(screen.getByLabelText('Import permalink'), { target: { value: hash } })
    fireEvent.click(screen.getByRole('button', { name: 'Restore run' }))
    await waitFor(() => expect(onRestore).toHaveBeenCalledWith(evaluation.manifest))
  })

  it('rejects an invalid permalink', async () => {
    const onRestore = vi.fn()
    render(<ExportPanel evaluation={evaluation} onRestore={onRestore} />)
    fireEvent.change(screen.getByLabelText('Import permalink'), {
      target: { value: '#run=garbage' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Restore run' }))
    expect(await screen.findByText(/not a valid/)).toBeInTheDocument()
    expect(onRestore).not.toHaveBeenCalled()
  })
})
