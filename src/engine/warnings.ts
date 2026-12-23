/**
 * Warning grouping and summaries (EF-35).
 *
 * Warnings are deduped by code, the worst severity wins and the groups are
 * sorted exotic -> caution -> info. Atoms touched by a warning are collected so
 * the 3D scene can draw a halo around them.
 */

import type { EngineWarning, WarningCode, WarningSeverity } from './types'

export const WARNING_SEVERITY_RANK: Record<WarningSeverity, number> = {
  info: 0,
  caution: 1,
  exotic: 2,
}

export const WARNING_SEVERITY_LABELS: Record<WarningSeverity, string> = {
  info: 'Info',
  caution: 'Caution',
  exotic: 'Exotic',
}

export interface WarningGroup {
  key: string
  code: WarningCode
  severity: WarningSeverity
  title: string
  count: number
  /** Unique messages, in first-seen order. */
  messages: string[]
  /** Elements involved, sorted. */
  atoms: string[]
  warnings: EngineWarning[]
}

export function groupWarnings(warnings: EngineWarning[]): WarningGroup[] {
  const groups = new Map<WarningCode, WarningGroup>()

  for (const warning of warnings) {
    const current = groups.get(warning.code)
    if (!current) {
      groups.set(warning.code, {
        key: warning.code,
        code: warning.code,
        severity: warning.severity,
        title: warning.title,
        count: 1,
        messages: [warning.message],
        atoms: [...(warning.atoms ?? [])].sort(),
        warnings: [warning],
      })
      continue
    }

    current.count += 1
    current.warnings.push(warning)
    if (WARNING_SEVERITY_RANK[warning.severity] > WARNING_SEVERITY_RANK[current.severity]) {
      current.severity = warning.severity
      current.title = warning.title
    }
    if (!current.messages.includes(warning.message)) current.messages.push(warning.message)
    for (const atom of warning.atoms ?? []) {
      if (!current.atoms.includes(atom)) current.atoms.push(atom)
    }
  }

  const result = [...groups.values()]
  for (const group of result) group.atoms.sort()
  return result.sort(
    (a, b) =>
      WARNING_SEVERITY_RANK[b.severity] - WARNING_SEVERITY_RANK[a.severity] ||
      a.code.localeCompare(b.code),
  )
}

export function countWarnings(warnings: EngineWarning[]): Record<WarningSeverity, number> {
  const counts: Record<WarningSeverity, number> = { info: 0, caution: 0, exotic: 0 }
  for (const warning of warnings) counts[warning.severity] += 1
  return counts
}

/** Symbols touched by warnings, for the 3D halo. */
export function warnedAtoms(warnings: EngineWarning[]): string[] {
  const symbols = new Set<string>()
  for (const warning of warnings) {
    for (const atom of warning.atoms ?? []) symbols.add(atom)
  }
  return [...symbols].sort()
}
