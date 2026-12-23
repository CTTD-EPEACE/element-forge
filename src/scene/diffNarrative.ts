/**
 * "What changed & why" narrative for a diff (EF-37).
 *
 * Every entry in an EvaluationDiff becomes one plain-language sentence with a
 * direction (increase / decrease / changed / added / removed), the confidence
 * it inherits and the elements to highlight in the before/after scene.
 */

import type { Confidence } from '../data/element'
import type { EvaluationDiff } from '../engine/diff'

export type NarrativeDirection = 'increase' | 'decrease' | 'changed' | 'added' | 'removed'

export interface DiffNarrativeEntry {
  id: string
  kind: 'metric' | 'bond' | 'oxidation' | 'warning'
  direction: NarrativeDirection
  /** Plain-language sentence. */
  text: string
  before: string
  after: string
  confidence: Confidence
  /** Elements involved, for the scene highlight. */
  atoms: string[]
}

const signed = (value: number | null) =>
  value === null ? 'none' : value > 0 ? `+${value}` : `${value}`

function directionOf(before: number | null, after: number | null): NarrativeDirection {
  if (before === null) return 'added'
  if (after === null) return 'removed'
  if (after > before) return 'increase'
  if (after < before) return 'decrease'
  return 'changed'
}

export function directionLabel(direction: NarrativeDirection): string {
  switch (direction) {
    case 'increase':
      return 'increase'
    case 'decrease':
      return 'decrease'
    case 'added':
      return 'added'
    case 'removed':
      return 'removed'
    default:
      return 'changed'
  }
}

export function directionGlyph(direction: NarrativeDirection): string {
  switch (direction) {
    case 'increase':
    case 'added':
      return '▲'
    case 'decrease':
    case 'removed':
      return '▼'
    default:
      return '◆'
  }
}

export function buildDiffNarrative(diff: EvaluationDiff): DiffNarrativeEntry[] {
  const entries: DiffNarrativeEntry[] = []

  for (const delta of diff.oxidation) {
    const direction = directionOf(delta.before, delta.after)
    entries.push({
      id: `oxidation:${delta.symbol}`,
      kind: 'oxidation',
      direction,
      text: `${delta.symbol}: oxidation state ${signed(delta.before)} → ${signed(delta.after)} (${
        direction === 'increase'
          ? 'more positive'
          : direction === 'decrease'
            ? 'more negative'
            : 'changed'
      })`,
      before: signed(delta.before),
      after: signed(delta.after),
      confidence: 'derived',
      atoms: [delta.symbol],
    })
  }

  for (const delta of diff.bonds) {
    const direction =
      delta.change === 'added'
        ? 'added'
        : delta.change === 'removed'
          ? 'removed'
          : directionOf(delta.beforeOrder, delta.afterOrder)
    entries.push({
      id: `bond:${delta.pair.join('-')}`,
      kind: 'bond',
      direction,
      text:
        delta.change === 'order-changed'
          ? `${delta.pair.join('–')} bond order ${delta.beforeOrder} → ${delta.afterOrder} (${
              (delta.afterOrder ?? 0) > (delta.beforeOrder ?? 0) ? 'strengthened' : 'weakened'
            })`
          : `${delta.pair.join('–')} bond ${delta.change}`,
      before: delta.beforeOrder === null ? 'none' : String(delta.beforeOrder),
      after: delta.afterOrder === null ? 'none' : String(delta.afterOrder),
      confidence: 'speculative',
      atoms: [...delta.pair],
    })
  }

  for (const delta of diff.metrics) {
    const numeric = typeof delta.before === 'number' && typeof delta.after === 'number'
    entries.push({
      id: `metric:${delta.path}`,
      kind: 'metric',
      direction: numeric ? directionOf(delta.before as number, delta.after as number) : 'changed',
      text: numeric
        ? `${delta.label}: ${delta.before} → ${delta.after}${delta.unit ? ` ${delta.unit}` : ''} (${
            (delta.delta ?? 0) > 0 ? 'increased' : 'decreased'
          } by ${Math.abs(delta.delta ?? 0)})`
        : `${delta.label}: ${delta.before} → ${delta.after}`,
      before: String(delta.before),
      after: String(delta.after),
      confidence: delta.confidence,
      atoms: [],
    })
  }

  for (const delta of diff.warnings) {
    entries.push({
      id: `warning:${delta.code}:${delta.title}`,
      kind: 'warning',
      direction: delta.change === 'added' ? 'added' : 'removed',
      text: `${delta.change === 'added' ? 'New' : 'Resolved'} ${delta.severity} warning: ${delta.title}`,
      before: delta.change === 'added' ? 'absent' : 'present',
      after: delta.change === 'added' ? 'present' : 'absent',
      confidence: delta.severity === 'exotic' ? 'speculative' : 'derived',
      atoms: delta.atoms,
    })
  }

  return entries
}

/** Colour hint paired with the direction text (never colour alone). */
export function directionColor(direction: NarrativeDirection): string {
  switch (direction) {
    case 'increase':
    case 'added':
      return '#38bdf8'
    case 'decrease':
    case 'removed':
      return '#fb7185'
    default:
      return '#facc15'
  }
}
