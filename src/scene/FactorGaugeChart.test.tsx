import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import FactorGaugeChart from './FactorGaugeChart'
import type { FactorGauge } from './factorGauges'

const gauge = (overrides: Partial<FactorGauge>): FactorGauge => ({
  id: 'energy',
  label: 'Energy',
  value: 0.8,
  weight: 0.5,
  contribution: 0.4,
  confidence: 'derived',
  detail: 'ΔG = -120 kJ/mol',
  overridden: false,
  limiting: false,
  ...overrides,
})

describe('FactorGaugeChart', () => {
  it('renders a gauge per factor, the limiting explanation and a text alternative', () => {
    const gauges = [
      gauge({ id: 'energy', label: 'Energy' }),
      gauge({
        id: 'safety',
        label: 'Safety',
        value: 0.1,
        weight: 0.5,
        contribution: 0.05,
        limiting: true,
        detail: 'worst hazard: extreme',
      }),
    ]
    render(<FactorGaugeChart gauges={gauges} />)

    // two gauges + the stacked bar
    expect(screen.getAllByRole('img')).toHaveLength(3)
    expect(screen.getByRole('status')).toHaveTextContent(/Falls here: Safety/)
    expect(screen.getByText(/Text alternative/)).toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByText('Safety (limiting)')).toBeInTheDocument()
  })

  it('works for any number of factors', () => {
    render(<FactorGaugeChart gauges={[gauge({})]} />)
    // one gauge + the stacked bar
    expect(screen.getAllByRole('img')).toHaveLength(2)
  })
})
