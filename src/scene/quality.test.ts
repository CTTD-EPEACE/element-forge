import { describe, expect, it } from 'vitest'
import {
  clampQuality,
  degrade,
  nextQuality,
  qualityForAtomCount,
  QUALITY_PRESETS,
  upgrade,
} from './quality'

describe('quality presets', () => {
  it('degrades detail and caps as quality drops', () => {
    expect(QUALITY_PRESETS.high.sphereSegments).toBeGreaterThan(
      QUALITY_PRESETS.medium.sphereSegments,
    )
    expect(QUALITY_PRESETS.medium.sphereSegments).toBeGreaterThan(
      QUALITY_PRESETS.low.sphereSegments,
    )
    expect(QUALITY_PRESETS.high.maxAtoms).toBeGreaterThan(QUALITY_PRESETS.low.maxAtoms)
    expect(QUALITY_PRESETS.low.outline).toBe(false)
  })

  it('starts from the level the atom count can handle', () => {
    expect(qualityForAtomCount(50)).toBe('high')
    expect(qualityForAtomCount(700)).toBe('medium')
    expect(qualityForAtomCount(1500)).toBe('low')
  })

  it('moves one level at a time', () => {
    expect(degrade('high')).toBe('medium')
    expect(degrade('medium')).toBe('low')
    expect(degrade('low')).toBe('low')
    expect(upgrade('low')).toBe('medium')
    expect(upgrade('medium')).toBe('high')
    expect(upgrade('high')).toBe('high')
  })
})

describe('nextQuality', () => {
  it('drops a level below 40 fps', () => {
    expect(nextQuality('high', 20, 100)).toBe('medium')
    expect(nextQuality('medium', 20, 100)).toBe('low')
    expect(nextQuality('low', 20, 100)).toBe('low')
  })

  it('recovers above 55 fps, never above what the atom count allows', () => {
    expect(nextQuality('low', 60, 100)).toBe('medium')
    expect(nextQuality('low', 60, 1500)).toBe('low')
    expect(nextQuality('medium', 60, 1500)).toBe('medium')
  })

  it('keeps the level between the two thresholds', () => {
    expect(nextQuality('high', 45, 100)).toBe('high')
  })

  it('clamps an override to the atom-count ceiling', () => {
    expect(clampQuality('high', 'low')).toBe('low')
    expect(clampQuality('low', 'high')).toBe('low')
    expect(clampQuality('medium', 'medium')).toBe('medium')
  })
})
