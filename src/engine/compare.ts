/**
 * Compare mode logic (EF-41).
 *
 * Pin 2-4 evaluations into a tray, order them, and build a metric table with
 * per-pin deltas and best / worst markers. Pins are deduped by run id.
 */

import type { EngineEvaluation } from './evaluate'

export const MAX_COMPARE = 4

export type CompareDirection = 'higher' | 'lower' | 'neutral'

export interface CompareRow {
  id: string
  label: string
  unit: string
  direction: CompareDirection
  values: (number | null)[]
  /** Value minus the first pin's value (null when either side is unknown). */
  deltas: (number | null)[]
  bestIndex: number | null
  worstIndex: number | null
}

interface RowDefinition {
  id: string
  label: string
  unit: string
  direction: CompareDirection
  pick: (evaluation: EngineEvaluation) => number | null
}

const ROW_DEFINITIONS: RowDefinition[] = [
  {
    id: 'plausibility',
    label: 'Plausibility',
    unit: '',
    direction: 'higher',
    pick: (e) => e.plausibility.plausibility.value,
  },
  {
    id: 'enthalpy',
    label: 'ΔH',
    unit: 'kJ/mol',
    direction: 'lower',
    pick: (e) => e.thermodynamics.metrics.enthalpyKjMol.value,
  },
  {
    id: 'gibbs',
    label: 'ΔG',
    unit: 'kJ/mol',
    direction: 'lower',
    pick: (e) => e.thermodynamics.metrics.gibbsKjMol.value,
  },
  {
    id: 'density',
    label: 'Density',
    unit: 'g/cm³',
    direction: 'neutral',
    pick: (e) => e.material.densityGcm3.value,
  },
  {
    id: 'bandGap',
    label: 'Band gap',
    unit: 'eV',
    direction: 'neutral',
    pick: (e) => e.electronic.bandGapEv.value,
  },
  {
    id: 'reactivity',
    label: 'Reactivity',
    unit: '',
    direction: 'neutral',
    pick: (e) => e.reactivity.reactivityIndex.value,
  },
  {
    id: 'corrosion',
    label: 'Corrosion resistance',
    unit: '',
    direction: 'higher',
    pick: (e) => e.reactivity.corrosionResistance.value,
  },
  {
    id: 'feasibility',
    label: 'Synthesis feasibility',
    unit: '',
    direction: 'higher',
    pick: (e) => e.reality.synthesisFeasibility.value,
  },
]

/** Add a pin (deduped by run id, capped at MAX_COMPARE). */
export function addPin(
  pins: EngineEvaluation[],
  evaluation: EngineEvaluation,
): EngineEvaluation[] {
  if (pins.length >= MAX_COMPARE) return pins
  if (pins.some((pin) => pin.runId === evaluation.runId)) return pins
  return [...pins, evaluation]
}

export function removePin(pins: EngineEvaluation[], runId: string): EngineEvaluation[] {
  return pins.filter((pin) => pin.runId !== runId)
}

/** Move a pin one slot left (-1) or right (+1). */
export function movePin(
  pins: EngineEvaluation[],
  runId: string,
  direction: -1 | 1,
): EngineEvaluation[] {
  const index = pins.findIndex((pin) => pin.runId === runId)
  const target = index + direction
  if (index < 0 || target < 0 || target >= pins.length) return pins
  const next = [...pins]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

function extremes(
  values: (number | null)[],
  direction: CompareDirection,
): { bestIndex: number | null; worstIndex: number | null } {
  const numbers = values.filter((value): value is number => value !== null)
  if (direction === 'neutral' || numbers.length < 2 || new Set(numbers).size < 2) {
    return { bestIndex: null, worstIndex: null }
  }
  const best = direction === 'higher' ? Math.max(...numbers) : Math.min(...numbers)
  const worst = direction === 'higher' ? Math.min(...numbers) : Math.max(...numbers)
  return {
    bestIndex: values.findIndex((value) => value === best),
    worstIndex: values.findIndex((value) => value === worst),
  }
}

export function buildCompareTable(pins: EngineEvaluation[]): CompareRow[] {
  return ROW_DEFINITIONS.map((row) => {
    const values = pins.map((pin) => row.pick(pin))
    const baseline = values[0] ?? null
    return {
      id: row.id,
      label: row.label,
      unit: row.unit,
      direction: row.direction,
      values,
      deltas: values.map((value) =>
        value === null || baseline === null ? null : Number((value - baseline).toFixed(4)),
      ),
      ...extremes(values, row.direction),
    }
  })
}
