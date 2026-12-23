/** Pure helpers behind the 2D SVG view (EF-33) - no React, no three.js. */

import type { Vec3 } from './graph'

function variance(values: number[]): number {
  if (values.length === 0) return 0
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
}

/** Pick the two axes with the most spread (deterministic for ties: x, y, z). */
export function bestProjectionAxes(positions: Vec3[]): [number, number] {
  const spreads = [0, 1, 2].map((axis) => variance(positions.map((position) => position[axis])))
  const order = [0, 1, 2].sort((a, b) => spreads[b] - spreads[a] || a - b)
  return [order[0], order[1]]
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]
}

/** Readable text colour for a filled circle. */
export function contrastText(hex: string): string {
  const [r, g, b] = hexToRgb(hex)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? '#0f172a' : '#f8fafc'
}

/** Encode serialized SVG markup as a data URI (works without URL.createObjectURL). */
export function svgToDataUri(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
}
