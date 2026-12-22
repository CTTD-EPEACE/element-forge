/**
 * Helpers for building and combining metrics.
 *
 * Confidence is ordered from best to worst; combining two metrics keeps the
 * worse one, because a chain of estimates is only as good as its weakest link.
 */

import type { Confidence } from '../data/element'
import type { CategoricalMetric, Metric } from './types'

const CONFIDENCE_RANK: Record<Confidence, number> = {
  measured: 0,
  derived: 1,
  interpolated: 2,
  speculative: 3,
  unknown: 4,
}

/** The least trustworthy of the given confidences (unknown wins over all). */
export function worstConfidence(...values: Confidence[]): Confidence {
  if (values.length === 0) return 'unknown'
  return values.reduce((worst, value) =>
    CONFIDENCE_RANK[value] > CONFIDENCE_RANK[worst] ? value : worst,
  )
}

/** Order two confidences the same way the UI sorts badges. */
export function compareConfidence(a: Confidence, b: Confidence): number {
  return CONFIDENCE_RANK[a] - CONFIDENCE_RANK[b]
}

export function metric(
  value: number | null,
  unit: string,
  confidence: Confidence,
  source: string,
  note?: string,
): Metric {
  return { value, unit, confidence: value === null ? worstConfidence(confidence, 'unknown') : confidence, source, note }
}

/** A metric with no data: value null, confidence unknown. */
export function unknownMetric(unit: string, source: string, note?: string): Metric {
  return { value: null, unit, confidence: 'unknown', source, note }
}

export function categorical<T extends string>(
  value: T,
  confidence: Confidence,
  source: string,
  note?: string,
): CategoricalMetric<T> {
  return { value, confidence, source, note }
}

/** Human-readable metric, e.g. "55.845 u (measured)" or "unknown". */
export function formatMetric(m: Metric, digits = 2): string {
  if (m.value === null) return 'unknown'
  const number = Number.isInteger(m.value) ? String(m.value) : m.value.toFixed(digits)
  return m.unit ? `${number} ${m.unit}` : number
}

/** True when the metric has a value (not unknown). */
export function isKnown(m: Metric): m is Metric & { value: number } {
  return m.value !== null
}
