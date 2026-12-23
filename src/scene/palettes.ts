/**
 * Colour palettes for the 3D structure view.
 *
 * - `cpk`: the classic CPK element colours from the dataset (matches the
 *   element detail card).
 * - `colorblind`: a colour-blind-safe palette from the Tol bright set, mapped
 *   by element category so it also matches the periodic table legend.
 */

import type { Element, ElementCategory } from '../data/element'

export const PALETTE_IDS = ['cpk', 'colorblind'] as const
export type PaletteId = (typeof PALETTE_IDS)[number]

export const PALETTE_LABELS: Record<PaletteId, string> = {
  cpk: 'CPK element colours',
  colorblind: 'Colour-blind safe',
}

/** Tol bright palette - distinguishable for the common colour-vision deficiencies. */
export const COLORBLIND_CATEGORY_COLORS: Record<ElementCategory, string> = {
  'alkali-metal': '#ee8866',
  'alkaline-earth-metal': '#ccbb44',
  'transition-metal': '#4477aa',
  'post-transition-metal': '#66ccee',
  metalloid: '#44bb99',
  nonmetal: '#228833',
  halogen: '#99ddff',
  'noble-gas': '#aa3377',
  lanthanide: '#ee6677',
  actinide: '#ffaabb',
  unknown: '#bbbbbb',
}

export function colorForElement(element: Element, palette: PaletteId): string {
  return palette === 'colorblind'
    ? COLORBLIND_CATEGORY_COLORS[element.category]
    : element.cpkColor
}
