import type { EngineWarning } from '../engine/types'
import { countWarnings, WARNING_SEVERITY_LABELS } from '../engine/warnings'

const SEVERITY_STYLES = {
  exotic: 'border-rose-500/50 bg-rose-500/10 text-rose-200',
  caution: 'border-amber-500/50 bg-amber-500/10 text-amber-200',
  info: 'border-sky-500/50 bg-sky-500/10 text-sky-200',
} as const

const ORDER = ['exotic', 'caution', 'info'] as const

/** Inline severity badges for the workbench / metrics panel (EF-35). */
export default function WarningBadges({ warnings }: { warnings: EngineWarning[] }) {
  if (warnings.length === 0) {
    return <p className="text-[11px] text-slate-500">No warnings.</p>
  }
  const counts = countWarnings(warnings)

  return (
    <ul aria-label="Warning badges" className="flex flex-wrap gap-1">
      {ORDER.filter((severity) => counts[severity] > 0).map((severity) => (
        <li
          key={severity}
          className={`rounded-full border px-2 py-0.5 text-[11px] ${SEVERITY_STYLES[severity]}`}
        >
          {WARNING_SEVERITY_LABELS[severity]} · {counts[severity]}
        </li>
      ))}
    </ul>
  )
}
