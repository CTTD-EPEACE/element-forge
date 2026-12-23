/**
 * Explanation engine (EF-42).
 *
 * Turns rule codes into plain-language sentences:
 *
 * - one template per warning code, filled with the warning's own values,
 * - material classification rules,
 * - metric readouts,
 * - diff entries (oxidation, bonds, metrics, warnings).
 *
 * Language is hedged whenever the underlying confidence is speculative or
 * interpolated (`hedged: true`, "Estimated:" prefix). Grouping is by category
 * in a fixed order with ids sorted inside each group, so output is
 * deterministic.
 */

import type { EvaluationDiff } from './diff'
import { formatOxidationState } from './oxidation'
import type {
  ClassificationRule,
  EngineWarning,
  Explanation,
  ExplanationCategory,
  ExplanationGroup,
  Metric,
  WarningCode,
} from './types'
import { EXPLANATION_CATEGORIES } from './types'

const WARNING_CATEGORIES: Record<WarningCode, ExplanationCategory> = {
  'exotic-oxidation-state': 'oxidation',
  'negative-bond-order': 'bonding',
  'charge-imbalance': 'thermodynamics',
  'octet-violation': 'bonding',
  'electron-deficient': 'bonding',
  'noble-gas-reactivity': 'reactivity',
  'radioactive-input': 'safety',
  'synthetic-only': 'safety',
  'missing-electronegativity': 'bonding',
  'missing-property': 'general',
  'high-stoichiometry': 'structure',
}

type WarningTemplate = (warning: EngineWarning) => { text: string; hedged: boolean }

const WARNING_TEMPLATES: Record<WarningCode, WarningTemplate> = {
  'exotic-oxidation-state': (warning) => ({
    hedged: true,
    text: `An unusual oxidation state was assigned. ${warning.message} ${warning.why}`,
  }),
  'negative-bond-order': (warning) => ({
    hedged: true,
    text: `The estimated bond order is negative, which suggests an unstable bond. ${warning.message} Treat this as a speculative result.`,
  }),
  'charge-imbalance': (warning) => ({
    hedged: false,
    text: `The oxidation states do not balance to a neutral formula. ${warning.message}`,
  }),
  'octet-violation': (warning) => ({
    hedged: true,
    text: `An atom would exceed its octet. ${warning.message} ${warning.why}`,
  }),
  'electron-deficient': (warning) => ({
    hedged: true,
    text: `An atom would have fewer than eight valence electrons. ${warning.message}`,
  }),
  'noble-gas-reactivity': (warning) => ({
    hedged: true,
    text: `A noble gas is being asked to bond. ${warning.message} Only a few such compounds are known.`,
  }),
  'radioactive-input': (warning) => ({
    hedged: false,
    text: `A radioactive element is involved. ${warning.message}`,
  }),
  'synthetic-only': (warning) => ({
    hedged: false,
    text: `An element that does not occur naturally is involved. ${warning.message}`,
  }),
  'missing-electronegativity': (warning) => ({
    hedged: true,
    text: `Electronegativity is missing, so the bond type is less certain. ${warning.message}`,
  }),
  'missing-property': (warning) => ({
    hedged: true,
    text: `Some data is missing. ${warning.message}`,
  }),
  'high-stoichiometry': (warning) => ({
    hedged: true,
    text: `The formula is large, so every estimate has a wider error bar. ${warning.message}`,
  }),
}

function confidenceOfWarning(warning: EngineWarning): Explanation['confidence'] {
  if (warning.severity === 'exotic') return 'speculative'
  if (warning.severity === 'caution') return 'interpolated'
  return 'derived'
}

export function explainWarning(warning: EngineWarning): Explanation {
  const template =
    WARNING_TEMPLATES[warning.code] ?? ((item: EngineWarning) => ({ text: `${item.title}. ${item.message}`, hedged: false }))
  const { text, hedged } = template(warning)
  return {
    id: `warning:${warning.code}:${warning.title}`,
    category: WARNING_CATEGORIES[warning.code] ?? 'general',
    text: text.trim() || `${warning.title}: ${warning.message}`,
    confidence: confidenceOfWarning(warning),
    source: warning.code,
    hedged,
  }
}

export function explainMaterialRule(rule: ClassificationRule): Explanation {
  return {
    id: `material:${rule.id}`,
    category: 'material',
    text: `${rule.description} This rule argues for ${rule.materialClass} with weight ${rule.weight.toFixed(2)}.`,
    confidence: 'speculative',
    source: rule.id,
    hedged: true,
  }
}

export function explainMetric(
  id: string,
  label: string,
  metric: Metric,
  category: ExplanationCategory,
): Explanation | null {
  if (metric.value === null) return null
  const hedged =
    metric.confidence === 'speculative' ||
    metric.confidence === 'interpolated' ||
    metric.confidence === 'unknown'
  const prefix =
    metric.confidence === 'speculative'
      ? 'Estimated: '
      : metric.confidence === 'interpolated'
        ? 'Interpolated: '
        : ''
  return {
    id: `metric:${id}`,
    category,
    text: `${prefix}${label} is ${metric.value}${metric.unit ? ` ${metric.unit}` : ''}. Source: ${metric.source}.`,
    confidence: metric.confidence,
    source: metric.source,
    hedged,
  }
}

function categoryForPath(path: string): ExplanationCategory {
  if (path.startsWith('thermodynamics')) return 'thermodynamics'
  if (path.startsWith('structure')) return 'structure'
  if (path.startsWith('material')) return 'material'
  if (path.startsWith('electronic')) return 'material'
  if (path.startsWith('reactivity')) return 'reactivity'
  if (path.startsWith('reality')) return 'reality'
  if (path.startsWith('plausibility')) return 'confidence'
  return 'general'
}

/** One explanation per diff entry - never empty. */
export function explainDiff(diff: EvaluationDiff): Explanation[] {
  const explanations: Explanation[] = []

  for (const change of diff.oxidation) {
    explanations.push({
      id: `diff:oxidation:${change.symbol}`,
      category: 'oxidation',
      text: `${change.symbol} changes oxidation state from ${
        change.before === null ? 'none' : formatOxidationState(change.before)
      } to ${change.after === null ? 'none' : formatOxidationState(change.after)}.`,
      confidence: 'derived',
      source: 'diff.oxidation',
      hedged: false,
    })
  }

  for (const bond of diff.bonds) {
    const pair = bond.pair.join('–')
    const text =
      bond.change === 'order-changed'
        ? `The ${pair} bond order changes from ${bond.beforeOrder} to ${bond.afterOrder}, so the bond is estimated to be ${
            (bond.afterOrder ?? 0) > (bond.beforeOrder ?? 0) ? 'stronger' : 'weaker'
          }.`
        : `A ${pair} bond is ${bond.change === 'added' ? 'added' : 'removed'} in the new structure.`
    explanations.push({
      id: `diff:bond:${bond.pair.join('-')}`,
      category: 'bonding',
      text,
      confidence: 'speculative',
      source: 'diff.bonds',
      hedged: true,
    })
  }

  for (const metric of diff.metrics) {
    const numeric = typeof metric.before === 'number' && typeof metric.after === 'number'
    const hedged = metric.confidence === 'speculative' || metric.confidence === 'interpolated'
    explanations.push({
      id: `diff:metric:${metric.path}`,
      category: categoryForPath(metric.path),
      text: numeric
        ? `${hedged ? 'Estimated: ' : ''}${metric.label} moves from ${metric.before} to ${metric.after}${
            metric.unit ? ` ${metric.unit}` : ''
          } (${(metric.delta ?? 0) < 0 ? 'a decrease' : 'an increase'} of ${Math.abs(metric.delta ?? 0)}).`
        : `${hedged ? 'Estimated: ' : ''}${metric.label} changes from ${metric.before} to ${metric.after}.`,
      confidence: metric.confidence,
      source: metric.path,
      hedged,
    })
  }

  for (const warning of diff.warnings) {
    explanations.push({
      id: `diff:warning:${warning.code}:${warning.title}`,
      category: WARNING_CATEGORIES[warning.code] ?? 'general',
      text: `${warning.change === 'added' ? 'A new' : 'A now-resolved'} ${warning.severity} warning: ${warning.title}.`,
      confidence: warning.severity === 'exotic' ? 'speculative' : 'derived',
      source: warning.code,
      hedged: warning.severity === 'exotic',
    })
  }

  return explanations
}

/** Group by category in the fixed EXPLANATION_CATEGORIES order, ids sorted. */
export function groupExplanations(explanations: Explanation[]): ExplanationGroup[] {
  const groups = new Map<ExplanationCategory, Explanation[]>()
  for (const explanation of explanations) {
    const current = groups.get(explanation.category) ?? []
    current.push(explanation)
    groups.set(explanation.category, current)
  }
  return EXPLANATION_CATEGORIES.filter((category) => groups.has(category)).map((category) => ({
    category,
    explanations: [...(groups.get(category) ?? [])].sort((a, b) => a.id.localeCompare(b.id)),
  }))
}

export interface ExplanationMetricInput {
  id: string
  label: string
  metric: Metric
  category: ExplanationCategory
}

export interface ExplanationSources {
  warnings: EngineWarning[]
  materialRules: ClassificationRule[]
  metrics: ExplanationMetricInput[]
}

/** Collect and deterministically sort all explanations of one evaluation. */
export function buildExplanations({
  warnings,
  materialRules,
  metrics,
}: ExplanationSources): Explanation[] {
  const explanations: Explanation[] = [
    ...warnings.map(explainWarning),
    ...materialRules.slice(0, 5).map(explainMaterialRule),
  ]
  for (const { id, label, metric, category } of metrics) {
    const explanation = explainMetric(id, label, metric, category)
    if (explanation) explanations.push(explanation)
  }
  return explanations.sort((a, b) => a.id.localeCompare(b.id))
}
