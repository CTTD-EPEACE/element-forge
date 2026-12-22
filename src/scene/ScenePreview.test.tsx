import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ScenePreview from './ScenePreview'

describe('ScenePreview', () => {
  it('falls back to a static panel when WebGL is unavailable', () => {
    render(<ScenePreview color="#ffffff" />)
    expect(screen.getByText(/3D preview unavailable/i)).toBeInTheDocument()
  })
})
