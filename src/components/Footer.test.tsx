import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Footer, { FOOTER_LINKS } from './Footer'

describe('Footer', () => {
  it('lists the organisation applications', () => {
    render(<Footer />)
    const nav = screen.getByRole('navigation', { name: 'Our applications' })
    const links = within(nav).getAllByRole('link')
    expect(links).toHaveLength(FOOTER_LINKS.length)
    expect(within(nav).getByRole('link', { name: 'ScamShield-AI' })).toHaveAttribute(
      'href',
      'https://scamshield.epeace.in/app',
    )
    for (const link of links) expect(link).toHaveAttribute('target', '_blank')
  })

  it('shows the copyright and the powering company', () => {
    render(<Footer />)
    const year = new Date().getFullYear()
    expect(
      screen.getByText(
        new RegExp(`© ${year} CTTD EPEACE PRIVATE LIMITED\\. All rights reserved\\.`),
      ),
    ).toBeInTheDocument()
    expect(screen.getByText(/Powered by/)).toBeInTheDocument()
    expect(screen.getAllByText('CTTD EPEACE PRIVATE LIMITED').length).toBeGreaterThan(0)
  })
})
