import { render } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it } from 'vitest'
import App from '../App'

describe('accessibility', () => {
  it('has no serious or critical axe violations on the main view', async () => {
    const { container } = render(<App />)

    const results = await axe.run(container, {
      // jsdom has no layout, so contrast cannot be computed here; it is
      // covered by the documented manual check instead.
      rules: { 'color-contrast': { enabled: false } },
    })

    const serious = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    )
    expect(
      serious.map(
        (violation) =>
          `${violation.id}: ${violation.nodes
            .slice(0, 3)
            .map((node) => node.target.join(' '))
            .join(', ')}`,
      ),
    ).toEqual([])
  })
})
