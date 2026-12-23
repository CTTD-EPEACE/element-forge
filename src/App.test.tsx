import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App header', () => {
  it('shows the donate button before the 1.0.0 research-preview badge', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: /donate/i })).toBeInTheDocument()
    expect(screen.getByText('v1.0.0 - research preview')).toBeInTheDocument()
  })

  it('includes the footer and opens the donation dialog', () => {
    render(<App />)
    expect(screen.getByRole('navigation', { name: 'Our applications' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /donate/i }))
    expect(screen.getByRole('dialog', { name: 'Support Element Forge' })).toBeInTheDocument()
    expect(screen.getByText('cttdepeace@ybl')).toBeInTheDocument()
  })
})
