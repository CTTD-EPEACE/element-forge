import type { MetricLabel } from './labels'

/** Accessible DOM mirror of the in-scene labels (EF-30). */
export default function MetricLabelList({ labels }: { labels: MetricLabel[] }) {
  if (labels.length === 0) return null
  return (
    <ul aria-label="Metric labels" className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
      {labels.map((label) => (
        <li key={label.id} className="text-slate-400">
          <span className="font-semibold text-slate-200">{label.symbol}</span> {label.text}
          <span className="text-slate-600">
            {' '}
            · {label.group} · {label.confidence} · {label.source}
          </span>
        </li>
      ))}
    </ul>
  )
}
