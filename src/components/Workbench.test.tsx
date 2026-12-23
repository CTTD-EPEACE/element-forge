import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useWorkbench } from '../store/workbench'
import Workbench from './Workbench'

describe('Workbench', () => {
  beforeEach(() => useWorkbench.getState().clear())

  it('adds an element dropped onto the drop zone', () => {
    render(<Workbench />)
    fireEvent.drop(screen.getByTestId('workbench-dropzone'), {
      dataTransfer: { getData: () => 'Fe' },
    })
    expect(useWorkbench.getState().entries).toEqual([{ symbol: 'Fe', count: 1 }])
  })

  it('shows the formula and totals', () => {
    useWorkbench.getState().add('H')
    useWorkbench.getState().add('H')
    useWorkbench.getState().add('O')
    render(<Workbench />)
    expect(screen.getByText(/H2O · 3 atoms · 2 elements/)).toBeInTheDocument()
  })

  it('removes an element with the chip controls', () => {
    useWorkbench.getState().add('Na')
    render(<Workbench />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove all Na' }))
    expect(useWorkbench.getState().entries).toEqual([])
  })

  it('shows the element mass in a tooltip on hover', () => {
    useWorkbench.getState().add('H')
    render(<Workbench />)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    fireEvent.mouseEnter(screen.getByTestId('chip-H'))
    expect(screen.getByRole('tooltip')).toHaveTextContent(/Hydrogen \(H\) · atomic mass 1\.008 u/)

    fireEvent.mouseLeave(screen.getByTestId('chip-H'))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})
