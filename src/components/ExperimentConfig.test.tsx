import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CONDITION_PRESETS, DEFAULT_CONDITIONS } from '../engine/conditions'
import ExperimentConfig from './ExperimentConfig'

describe('ExperimentConfig', () => {
  it('renders the condition inputs with units', () => {
    render(<ExperimentConfig value={DEFAULT_CONDITIONS} onChange={() => {}} />)
    expect(screen.getByLabelText('Temperature (K)')).toBeInTheDocument()
    expect(screen.getByLabelText('Pressure (kPa)')).toBeInTheDocument()
    expect(screen.getByLabelText('Duration (s)')).toBeInTheDocument()
    expect(screen.getByLabelText('Catalyst')).toBeInTheDocument()
    expect(screen.getByLabelText('Environment')).toBeInTheDocument()
  })

  it('applies a preset', () => {
    const onChange = vi.fn()
    render(<ExperimentConfig value={DEFAULT_CONDITIONS} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'High T' }))
    expect(onChange).toHaveBeenCalledWith(CONDITION_PRESETS['high-temperature'])
  })

  it('commits valid edits', () => {
    const onChange = vi.fn()
    render(<ExperimentConfig value={DEFAULT_CONDITIONS} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Temperature (K)'), { target: { value: '500' } })
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_CONDITIONS, temperatureK: 500 })
  })

  it('rejects invalid values with a clear message', () => {
    const onChange = vi.fn()
    render(<ExperimentConfig value={DEFAULT_CONDITIONS} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Temperature (K)'), { target: { value: '0' } })
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('alert', { name: 'Condition errors' })).toHaveTextContent(
      /Temperature must be between/,
    )
  })
})
