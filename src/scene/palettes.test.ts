import { describe, expect, it } from 'vitest'
import { ELEMENT_CATEGORIES } from '../components/elementCategories'
import { elementsBySymbol } from '../data/elements'
import { COLORBLIND_CATEGORY_COLORS, colorForElement, PALETTE_IDS } from './palettes'

describe('colour palettes', () => {
  it('uses the dataset CPK colour for the cpk palette', () => {
    expect(colorForElement(elementsBySymbol.get('O')!, 'cpk')).toBe('#ff0d0d')
  })

  it('maps every category in the colour-blind palette', () => {
    for (const category of ELEMENT_CATEGORIES) {
      expect(COLORBLIND_CATEGORY_COLORS[category], category).toMatch(/^#[0-9a-f]{6}$/i)
    }
    expect(colorForElement(elementsBySymbol.get('Na')!, 'colorblind')).toBe(
      COLORBLIND_CATEGORY_COLORS['alkali-metal'],
    )
  })

  it('exposes exactly two palettes', () => {
    expect(PALETTE_IDS).toEqual(['cpk', 'colorblind'])
  })
})
