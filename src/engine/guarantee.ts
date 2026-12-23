/**
 * Always-produce-output guarantee (EF-38).
 *
 * The UI never sees an exception from the engine:
 *
 * - invalid entries (non-positive or fractional counts, unknown symbols) are
 *   dropped with a typed, explainable diagnostic,
 * - a mix with nothing left returns `ok: false` plus an `empty-mix` diagnostic,
 * - any unexpected failure is caught and returned as an `evaluation-failed`
 *   diagnostic with the error message.
 *
 * In other words: either an annotated evaluation, or a typed diagnostic that
 * explains why there is none.
 */

import { elementsBySymbol } from '../data/elements'
import { evaluateMix, type EngineEvaluation } from './evaluate'
import type { ElementMix, ElementMixEntry } from './mix'
import type { EngineOptions } from './types'

export const DIAGNOSTIC_CODES = [
  'empty-mix',
  'invalid-count',
  'unknown-element',
  'evaluation-failed',
] as const
export type DiagnosticCode = (typeof DIAGNOSTIC_CODES)[number]

export interface EngineDiagnostic {
  code: DiagnosticCode
  /** Short, user-facing message. */
  message: string
  /** What the engine did about it. */
  detail: string
  /** Element symbol involved, when applicable. */
  symbol?: string
}

export interface GuaranteedEvaluation {
  ok: boolean
  evaluation: EngineEvaluation | null
  /** Always non-empty when `evaluation` is null. */
  diagnostics: EngineDiagnostic[]
}

export function evaluateMixGuaranteed(
  mix: ElementMix,
  options: EngineOptions = {},
): GuaranteedEvaluation {
  const diagnostics: EngineDiagnostic[] = []
  const entries: ElementMixEntry[] = []

  for (const entry of mix.entries ?? []) {
    if (!Number.isInteger(entry.count) || entry.count <= 0) {
      diagnostics.push({
        code: 'invalid-count',
        symbol: entry.symbol,
        message: `${entry.symbol} has an invalid count (${entry.count}) and was ignored.`,
        detail: 'Counts must be positive integers.',
      })
      continue
    }
    if (!elementsBySymbol.has(entry.symbol)) {
      diagnostics.push({
        code: 'unknown-element',
        symbol: entry.symbol,
        message: `${entry.symbol} is not in the element dataset and was ignored.`,
        detail: 'The rest of the mix was still evaluated.',
      })
      continue
    }
    entries.push(entry)
  }

  if (entries.length === 0) {
    diagnostics.push({
      code: 'empty-mix',
      message: 'There is nothing to evaluate.',
      detail: 'Add at least one element with a positive count.',
    })
    return { ok: false, evaluation: null, diagnostics }
  }

  try {
    return { ok: true, evaluation: evaluateMix({ entries }, options), diagnostics }
  } catch (error) {
    diagnostics.push({
      code: 'evaluation-failed',
      message: 'The engine could not evaluate this mix.',
      detail: error instanceof Error ? error.message : String(error),
    })
    return { ok: false, evaluation: null, diagnostics }
  }
}
