import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import ResearchNotice from './ResearchNotice'

describe('ResearchNotice', () => {
  beforeEach(() => localStorage.clear())

  it('shows the full disclaimer once and remembers the dismissal', () => {
    const { unmount } = render(<ResearchNotice />)
    const notice = screen.getByRole('status', { name: 'Research notice' })
    expect(notice).toHaveTextContent(/does not provide synthesis instructions/i)
    expect(notice).toHaveTextContent(/not a safety assessment/i)
    expect(screen.getByRole('link', { name: 'Read more' })).toHaveAttribute('href', '/docs/FAQ.html')

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByRole('status', { name: 'Research notice' })).not.toBeInTheDocument()

    // Survives a remount (a reload).
    unmount()
    render(<ResearchNotice />)
    expect(screen.queryByRole('status', { name: 'Research notice' })).not.toBeInTheDocument()
  })
})
