import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Footer, { FOOTER_LINKS } from './Footer'

describe('Footer', () => {
  it('centres the application links', () => {
    render(<Footer />)
    const nav = screen.getByRole('navigation', { name: 'Our applications' })
    const links = within(nav).getAllByRole('link')
    expect(links).toHaveLength(FOOTER_LINKS.length + 1)

    expect(nav.querySelector('ul')?.className).toContain('justify-center')
    expect(within(nav).getByRole('link', { name: 'Docs' })).toHaveAttribute('href', '/docs/')
    expect(within(nav).getByRole('link', { name: 'Games' })).toHaveAttribute(
      'href',
      'https://games.cttdepeace.com',
    )
    expect(within(nav).getByRole('link', { name: 'Jobs' })).toHaveAttribute(
      'href',
      'https://apply.epeace.in',
    )
    expect(within(nav).getByRole('link', { name: 'ScamShield-AI' })).toHaveAttribute(
      'href',
      'https://scamshield.epeace.in/app',
    )
    for (const link of links.filter((link) => link.textContent !== 'Docs')) {
      expect(link).toHaveAttribute('target', '_blank')
    }
  })

  it('puts the copyright left and the powered-by right on the same row', () => {
    render(<Footer />)
    const year = new Date().getFullYear()
    const copyright = screen.getByText(
      new RegExp(`© ${year} CTTD EPEACE PRIVATE LIMITED\\. All rights reserved\\.`),
    )
    const powered = screen.getByText(/Powered by/)

    expect(powered.parentElement).toBe(copyright.parentElement)
    const row = copyright.parentElement!
    expect(row.className).toContain('justify-between')
    expect(powered.className).toContain('sm:text-right')
  })

  it('keeps a permanent short disclaimer linking the limitations', () => {
    render(<Footer />)
    expect(screen.getByText(/Heuristic estimates, not laboratory results/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Read the limitations' })).toHaveAttribute(
      'href',
      '/docs/FAQ.html',
    )
  })
})
