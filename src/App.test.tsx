import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App header', () => {
  it('shows the docs link and the donate button before the 1.0.0 research-preview badge', () => {
    render(<App />)
    const header = screen.getByRole('banner')
    expect(within(header).getByRole('link', { name: 'Docs' })).toHaveAttribute('href', '/docs/')
    expect(within(header).getByRole('button', { name: /donate/i })).toBeInTheDocument()
    expect(within(header).getByText('v1.0.0 - research preview')).toBeInTheDocument()
  })

  it('includes the footer and opens the donation dialog', () => {
    render(<App />)
    expect(screen.getByRole('navigation', { name: 'Our applications' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /donate/i }))
    expect(screen.getByRole('dialog', { name: 'Support Element Forge' })).toBeInTheDocument()
    expect(screen.getByText('cttdepeace@ybl')).toBeInTheDocument()
  })
})
