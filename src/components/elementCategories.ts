import type { ElementCategory } from '../data/element'

export const ELEMENT_CATEGORY_COLORS: Record<ElementCategory, string> = {
  'alkali-metal': '#fb923c',
  'alkaline-earth-metal': '#fbbf24',
  'transition-metal': '#38bdf8',
  'post-transition-metal': '#22d3ee',
  metalloid: '#2dd4bf',
  nonmetal: '#4ade80',
  halogen: '#a3e635',
  'noble-gas': '#c084fc',
  lanthanide: '#f472b6',
  actinide: '#fb7185',
  unknown: '#94a3b8',
}

export const ELEMENT_CATEGORY_LABELS: Record<ElementCategory, string> = {
  'alkali-metal': 'Alkali metal',
  'alkaline-earth-metal': 'Alkaline earth metal',
  'transition-metal': 'Transition metal',
  'post-transition-metal': 'Post-transition metal',
  metalloid: 'Metalloid',
  nonmetal: 'Nonmetal',
  halogen: 'Halogen',
  'noble-gas': 'Noble gas',
  lanthanide: 'Lanthanide',
  actinide: 'Actinide',
  unknown: 'Unknown',
}

export const ELEMENT_CATEGORIES: ElementCategory[] = [
  'alkali-metal',
  'alkaline-earth-metal',
  'transition-metal',
  'post-transition-metal',
  'metalloid',
  'nonmetal',
  'halogen',
  'noble-gas',
  'lanthanide',
  'actinide',
  'unknown',
]
