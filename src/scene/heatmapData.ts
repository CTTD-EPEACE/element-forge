/** Element x outcome heatmap data for the factor dashboard (EF-66). */

import { elementsBySymbol } from '../data/elements'
import { DATASET_HAZARD_SEVERITY } from '../engine/hazards'
import type { EngineEvaluation } from '../engine/evaluate'
import type { HazardSeverity } from '../engine/types'

export interface HeatmapRow {
  id: string
  label: string
}

export interface HeatmapColumn {
  id: string
  label: string
}

export interface HeatmapData {
  rows: HeatmapRow[]
  columns: HeatmapColumn[]
  /** rows x columns, each 0..1. */
  values: number[][]
}

const SEVERITY_RANK: Record<HazardSeverity, number> = {
  info: 0,
  caution: 1,
  danger: 2,
  extreme: 3,
}

/** Single-hue sequential scale: monotonic luminance, so it is colour-blind safe. */
export function heatColor(value: number): string {
  const v = Math.max(0, Math.min(1, value))
  if (v < 0.2) return '#0f172a'
  if (v < 0.4) return '#1e3a5f'
  if (v < 0.6) return '#1d4ed8'
  if (v < 0.8) return '#3b82f6'
  return '#93c5fd'
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** Per-element scores for each factor column, all derived from dataset / engine values. */
export function elementFactorHeatmap(evaluation: EngineEvaluation): HeatmapData {
  const columns: HeatmapColumn[] = [
    { id: 'energy', label: 'Energy' },
    { id: 'resources', label: 'Resources' },
    { id: 'conditions', label: 'Conditions' },
    { id: 'stability', label: 'Stability' },
    { id: 'safety', label: 'Safety' },
  ]

  const rows = evaluation.mix.entries.map((entry) => ({
    id: entry.symbol,
    label: entry.symbol,
  }))

  const values = evaluation.mix.entries.map(({ symbol }) => {
    const element = elementsBySymbol.get(symbol)
    if (!element) return columns.map(() => 0)

    const bondEnergies = evaluation.bonding.bonds
      .filter((bond) => bond.pair.includes(symbol))
      .map((bond) => bond.energyKjMol.value)
      .filter((value): value is number => value !== null)
    const energy =
      bondEnergies.length === 0
        ? 0.5
        : clamp01(bondEnergies.reduce((sum, value) => sum + value, 0) / bondEnergies.length / 600)

    const abundance = Math.max(
      element.crustAbundancePpm ?? 0,
      element.oceanAbundancePpm ?? 0,
      element.atmosphereAbundancePpm ?? 0,
    )
    const resources =
      abundance <= 0
        ? element.synthetic
          ? 0.05
          : 0.2
        : clamp01((Math.log10(abundance) + 6) / 10)

    const conditions = element.synthetic ? 0.1 : element.radioactive ? 0.5 : 0.9
    const stability = element.radioactive ? 0.2 : 0.9

    const worstHazard = element.hazards.reduce(
      (worst, hazard) => Math.max(worst, SEVERITY_RANK[DATASET_HAZARD_SEVERITY[hazard]]),
      -1,
    )
    const safety = worstHazard < 0 ? 1 : 1 - worstHazard / 3

    return [energy, resources, conditions, stability, safety]
  })

  return { rows, columns, values }
}
