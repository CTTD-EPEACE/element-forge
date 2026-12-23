/**
 * Signed electron-shift bond model (EF-34).
 *
 * Every bond gets a signed shift: the fraction of an electron that the bond
 * polarity moves toward the more electronegative atom (bond order x percent
 * ionic character). The shift is accumulated into per-element partial charges,
 * and the total charge is checked to be conserved.
 *
 * A shift is marked `exotic` when it contradicts the assigned oxidation states
 * (electrons would flow toward the atom that is assigned the more positive
 * state) or when either state was forced / is outside the observed range. Such
 * bonds always produce an explanation with before -> after values.
 */

import { elementsBySymbol } from '../data/elements'
import type { BondResult } from './bonding'
import { formatOxidationState } from './oxidation'
import { worstConfidence } from './metric'
import { normalizeMix, type ElementMix } from './mix'
import type { OxidationResult } from './oxidation'
import type { ElectronShift, ElectronShiftResult, EngineWarning } from './types'

export interface ElectronShiftInput {
  mix: ElementMix
  oxidation: OxidationResult
  bonding: BondResult
}

export interface ElectronShiftAnalysis extends ElectronShiftResult {
  warnings: EngineWarning[]
}

export function analyzeElectronShifts({
  mix,
  oxidation,
  bonding,
}: ElectronShiftInput): ElectronShiftAnalysis {
  const entries = normalizeMix(mix).entries
  const counts = new Map(entries.map((entry) => [entry.symbol, entry.count]))
  const assignments = new Map(oxidation.assignments.map((item) => [item.symbol, item]))
  const totals = new Map<string, number>()
  const exoticElements = new Set<string>()
  const bonds: ElectronShift[] = []

  for (const bond of bonding.bonds) {
    const [a, b] = bond.pair
    const enA = elementsBySymbol.get(a)?.electronegativityPauling ?? null
    const enB = elementsBySymbol.get(b)?.electronegativityPauling ?? null
    const towardB = enA !== null && enB !== null ? enB >= enA : true

    const order = bond.bondOrder.value ?? 1
    const ionic = (bond.ionicCharacter.value ?? 0) / 100
    const shift = Number(((towardB ? 1 : -1) * Math.abs(order) * ionic).toFixed(4))

    const countA = counts.get(a) ?? 1
    const countB = counts.get(b) ?? 1
    const weight = a === b ? (countA * (countA - 1)) / 2 : countA * countB

    const assignmentA = assignments.get(a)
    const assignmentB = assignments.get(b)
    const counter =
      assignmentA && assignmentB
        ? towardB
          ? assignmentB.state > assignmentA.state
          : assignmentA.state > assignmentB.state
        : false
    const forced = [assignmentA, assignmentB].some(
      (assignment) =>
        assignment !== undefined &&
        (assignment.origin === 'forced' || assignment.origin === 'dataset-exotic'),
    )
    const exotic = Boolean(counter || forced)
    if (exotic) {
      exoticElements.add(a)
      exoticElements.add(b)
    }

    bonds.push({
      pair: [a, b],
      shift,
      bondOrder: order,
      exotic,
      confidence: worstConfidence(
        bond.bondOrder.confidence,
        bond.ionicCharacter.confidence,
      ),
      source: 'bond polarity: bond order x ionic character',
    })

    // A positive shift moves electrons from a to b: a becomes more positive.
    totals.set(a, (totals.get(a) ?? 0) + shift * weight)
    totals.set(b, (totals.get(b) ?? 0) - shift * weight)
  }

  const partialCharges: Record<string, number> = {}
  for (const [symbol, count] of counts) {
    partialCharges[symbol] = Number(((totals.get(symbol) ?? 0) / count).toFixed(4))
  }

  const netCharge = Number(
    entries
      .reduce((sum, entry) => sum + (partialCharges[entry.symbol] ?? 0) * entry.count, 0)
      .toFixed(9),
  )

  const warnings: EngineWarning[] = []
  for (const assignment of oxidation.assignments) {
    const element = elementsBySymbol.get(assignment.symbol)
    if (!element) continue

    const known = element.oxidationStates.map((state) => state.value)
    const forced =
      assignment.origin === 'forced' || assignment.origin === 'dataset-exotic'
    const outside = !known.includes(assignment.state)
    if (!forced && !outside) continue

    const nearest = known.length
      ? known.reduce(
          (best, value) =>
            Math.abs(value - assignment.state) < Math.abs(best - assignment.state)
              ? value
              : best,
          known[0],
        )
      : 0

    warnings.push({
      code: 'exotic-oxidation-state',
      severity: 'exotic',
      title: `${assignment.symbol}: exotic electron configuration`,
      message: `The assigned state ${formatOxidationState(assignment.state)} is unusual for ${element.name}, so its electron shift is flagged as exotic.`,
      why:
        assignment.origin === 'forced'
          ? 'The oxidation state was forced by the user.'
          : 'The state lies outside the observed range for this element.',
      changes: [
        {
          path: `oxidation.${assignment.symbol}`,
          label: `${assignment.symbol} oxidation state`,
          before: nearest,
          after: assignment.state,
        },
      ],
      atoms: [assignment.symbol],
      explanationKey: 'exotic-oxidation-state',
    })
  }

  return {
    bonds,
    partialCharges,
    netCharge,
    conserved: Math.abs(netCharge) < 1e-6,
    exoticElements: [...exoticElements].sort(),
    warnings,
  }
}
