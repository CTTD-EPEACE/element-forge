/**
 * In-scene metric labels (EF-30).
 *
 * One label per element and group (oxidation state, partial charge), attached
 * to the first atom of that element. Filtering handles the group toggles and
 * decluttering: as the camera zooms out the charge labels disappear first,
 * then everything but nothing at all.
 */

import type { Confidence } from '../data/element'
import { formatOxidationState } from '../engine/oxidation'
import type { SceneGraph, Vec3 } from './graph'

export const LABEL_GROUPS = ['oxidation', 'charge'] as const
export type LabelGroup = (typeof LABEL_GROUPS)[number]

export const LABEL_GROUP_LABELS: Record<LabelGroup, string> = {
  oxidation: 'Oxidation state',
  charge: 'Partial charge',
}

export interface MetricLabel {
  id: string
  atomId: string
  symbol: string
  group: LabelGroup
  text: string
  value: number
  confidence: Confidence
  source: string
  position: Vec3
}

export function buildMetricLabels(graph: SceneGraph): MetricLabel[] {
  const labels: MetricLabel[] = []
  const seen = new Set<string>()

  for (const atom of graph.atoms) {
    if (atom.oxidationState !== null) {
      const id = `oxidation:${atom.symbol}`
      if (!seen.has(id)) {
        seen.add(id)
        labels.push({
          id,
          atomId: atom.id,
          symbol: atom.symbol,
          group: 'oxidation',
          text: formatOxidationState(atom.oxidationState),
          value: atom.oxidationState,
          confidence: 'derived',
          source: 'oxidation-state assignment',
          position: atom.position,
        })
      }
    }

    if (atom.partialCharge.value !== null) {
      const id = `charge:${atom.symbol}`
      if (!seen.has(id)) {
        seen.add(id)
        const value = atom.partialCharge.value
        labels.push({
          id,
          atomId: atom.id,
          symbol: atom.symbol,
          group: 'charge',
          text: `δ${value >= 0 ? '+' : ''}${value.toFixed(2)}`,
          value,
          confidence: atom.partialCharge.confidence,
          source: atom.partialCharge.source,
          position: atom.position,
        })
      }
    }
  }

  return labels
}

export interface LabelFilter {
  groups?: readonly LabelGroup[]
  /** Camera zoom: 1 = default, < 1 zoomed out, > 1 zoomed in. */
  zoomLevel?: number
  maxPerGroup?: number
}

export function filterLabels(
  labels: MetricLabel[],
  { groups = LABEL_GROUPS, zoomLevel = 1, maxPerGroup = 4 }: LabelFilter = {},
): MetricLabel[] {
  // Declutter: drop charge labels first, then all labels, when zoomed out.
  const allowedGroups: LabelGroup[] =
    zoomLevel < 0.5 ? [] : zoomLevel < 0.8 ? ['oxidation'] : [...LABEL_GROUPS]

  const perGroup = new Map<LabelGroup, number>()
  const result: MetricLabel[] = []
  for (const label of labels) {
    if (!groups.includes(label.group) || !allowedGroups.includes(label.group)) continue
    const used = perGroup.get(label.group) ?? 0
    if (used >= maxPerGroup) continue
    perGroup.set(label.group, used + 1)
    result.push(label)
  }
  return result
}
