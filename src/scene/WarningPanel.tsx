import { useMemo, useState } from 'react'
import type { EngineWarning, WarningSeverity } from '../engine/types'
import { groupWarnings, WARNING_SEVERITY_LABELS } from '../engine/warnings'

const SEVERITIES: WarningSeverity[] = ['exotic', 'caution', 'info']

const SEVERITY_STYLES = {
  exotic: 'border-rose-500/50 bg-rose-500/10 text-rose-200',
  caution: 'border-amber-500/50 bg-amber-500/10 text-amber-200',
  info: 'border-sky-500/50 bg-sky-500/10 text-sky-200',
} as const

interface WarningPanelProps {
  warnings: EngineWarning[]
  title?: string
}

/** Grouped, deduped warning list with severity filters and an SR announcement. */
export default function WarningPanel({ warnings, title = 'Warnings' }: WarningPanelProps) {
  const [active, setActive] = useState<WarningSeverity[]>([...SEVERITIES])
  const groups = useMemo(() => groupWarnings(warnings), [warnings])
  const visible = groups.filter((group) => active.includes(group.severity))
  const critical = groups.find(
    (group) => group.severity === 'exotic' || group.severity === 'caution',
  )

  function toggle(severity: WarningSeverity) {
    setActive((current) =>
      current.includes(severity)
        ? current.filter((item) => item !== severity)
        : [...current, severity],
    )
  }

  return (
    <section
      aria-label={title}
      className="rounded-lg border border-slate-800 bg-slate-900/40 p-2"
    >
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
        {title} ({warnings.length})
      </h3>

      {critical && (
        <p key={critical.key} role="alert" className="sr-only">
          {critical.count} {critical.severity} warning{critical.count === 1 ? '' : 's'}:{' '}
          {critical.title}
        </p>
      )}

      <div role="group" aria-label="Severity filters" className="mt-1 flex flex-wrap gap-1">
        {SEVERITIES.map((severity) => {
          const count = groups.filter((group) => group.severity === severity).length
          return (
            <button
              key={severity}
              type="button"
              aria-pressed={active.includes(severity)}
              disabled={count === 0}
              onClick={() => toggle(severity)}
              className={`rounded-full border px-2 py-0.5 text-[11px] transition disabled:opacity-40 ${
                active.includes(severity)
                  ? SEVERITY_STYLES[severity]
                  : 'border-slate-700 text-slate-400 hover:border-slate-500'
              }`}
            >
              {WARNING_SEVERITY_LABELS[severity]} ({count})
            </button>
          )
        })}
      </div>

      {visible.length === 0 ? (
        <p className="mt-1 text-[11px] text-slate-500">No warnings at this severity.</p>
      ) : (
        <ul aria-label="Grouped warnings" className="mt-1 space-y-1">
          {visible.map((group) => (
            <li
              key={group.key}
              className="rounded border border-slate-800 bg-slate-950/40 px-2 py-1 text-[11px]"
            >
              <div className="flex items-baseline gap-2">
                <span className={`rounded-full border px-1.5 py-0.5 ${SEVERITY_STYLES[group.severity]}`}>
                  {WARNING_SEVERITY_LABELS[group.severity]}
                </span>
                <span className="font-semibold text-slate-200">{group.title}</span>
                {group.count > 1 && <span className="text-slate-500">×{group.count}</span>}
              </div>
              {group.messages.map((message) => (
                <p key={message} className="mt-0.5 text-slate-400">
                  {message}
                </p>
              ))}
              {group.atoms.length > 0 && (
                <p className="mt-0.5 text-slate-500">Atoms: {group.atoms.join(', ')}</p>
              )}
              {group.warnings[0].explanationKey && (
                <p className="mt-0.5 text-slate-600">Rule: {group.warnings[0].explanationKey}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
