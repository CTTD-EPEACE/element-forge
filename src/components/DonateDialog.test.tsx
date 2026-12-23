import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DonateDialog from './DonateDialog'

const clearClipboard = () => Reflect.deleteProperty(navigator, 'clipboard')

describe('DonateDialog', () => {
  afterEach(clearClipboard)

  it('opens with the UPI details', () => {
    render(<DonateDialog open onClose={() => {}} />)
    const dialog = screen.getByRole('dialog', { name: 'Support Element Forge' })
    expect(dialog).toHaveAttribute('open')
    expect(screen.getByText('cttdepeace@ybl')).toBeInTheDocument()
    expect(screen.getByText('CTTD EPEACE PRIVATE LIMITED')).toBeInTheDocument()
  })

  it('switches donation method', () => {
    render(<DonateDialog open onClose={() => {}} />)
    fireEvent.click(screen.getByRole('tab', { name: '🏦 Bank' }))
    expect(screen.getByText('256666662021')).toBeInTheDocument()
    expect(screen.getByText('INDB0001011')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: '🌐 Airwallex' }))
    expect(screen.getByText('8484850416')).toBeInTheDocument()
  })

  it('copies a field to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    render(<DonateDialog open onClose={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: 'Copy UPI ID' }))
    expect(writeText).toHaveBeenCalledWith('cttdepeace@ybl')
    expect(await screen.findByText('UPI ID copied.')).toBeInTheDocument()
  })

  it('closes from the close button', () => {
    const onClose = vi.fn()
    render(<DonateDialog open onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close donation dialog' }))
    expect(onClose).toHaveBeenCalled()
  })
})
