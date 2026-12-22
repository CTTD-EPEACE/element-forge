import type { Element } from '../data/element'
import { ELEMENT_CATEGORY_COLORS, ELEMENT_CATEGORY_LABELS } from './elementCategories'

const CONFIDENCE_COLORS: Record<string, string> = {
  measured: '#4ade80',
  derived: '#38bdf8',
  interpolated: '#fbbf24',
  speculative: '#fb7185',
  unknown: '#64748b',
}

function ConfidenceDot({ element, field }: { element: Element; field: string }) {
  const entry = element.provenance[field]
  const confidence = entry?.confidence ?? 'unknown'
  const title = entry
    ? `${entry.source} · ${confidence}${entry.note ? ` - ${entry.note}` : ''}`
    : 'unknown'

  return (
    <span
      title={title}
      aria-label={`Source: ${title}`}
      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
      style={{ backgroundColor: CONFIDENCE_COLORS[confidence] }}
    />
  )
}

function formatState(value: number): string {
  return value > 0 ? `+${value}` : `${value}`
}

interface ElementDetailCardProps {
  element: Element | null
  onAdd: (symbol: string) => void
}

export default function ElementDetailCard({ element, onAdd }: ElementDetailCardProps) {
  if (!element) {
    return (
      <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-400">
        Select an element to inspect it.
      </section>
    )
  }

  const rows: Array<[string, string, string]> = [
    ['Mass', 'atomicMassU', `${element.atomicMassU} u`],
    ['Phase (STP)', 'phaseAtStp', element.phaseAtStp],
    [
      'Electronegativity',
      'electronegativityPauling',
      element.electronegativityPauling?.toString() ?? 'unknown',
    ],
    [
      'Oxidation states',
      'oxidationStates',
      element.oxidationStates.map((state) => formatState(state.value)).join(', '),
    ],
    [
      'Covalent radius',
      'covalentRadiusPm',
      element.covalentRadiusPm ? `${element.covalentRadiusPm} pm` : 'unknown',
    ],
    [
      'van der Waals',
      'vanDerWaalsRadiusPm',
      element.vanDerWaalsRadiusPm ? `${element.vanDerWaalsRadiusPm} pm` : 'unknown',
    ],
    [
      'Melting point',
      'meltingPointK',
      element.meltingPointK ? `${element.meltingPointK} K` : 'unknown',
    ],
    [
      'Boiling point',
      'boilingPointK',
      element.boilingPointK ? `${element.boilingPointK} K` : 'unknown',
    ],
    ['Density', 'densityGcm3', element.densityGcm3 ? `${element.densityGcm3} g/cm³` : 'unknown'],
    ['Configuration', 'electronConfiguration', element.electronConfiguration],
  ]

  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-baseline gap-3">
        <span className="text-3xl font-semibold text-slate-50">{element.symbol}</span>
        <span className="text-sm text-slate-300">{element.name}</span>
        <span className="ml-auto text-xs text-slate-500">Z={element.atomicNumber}</span>
      </div>

      <div
        className="mt-1 text-xs"
        style={{ color: ELEMENT_CATEGORY_COLORS[element.category] }}
      >
        {ELEMENT_CATEGORY_LABELS[element.category]}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        {rows.map(([label, field, value]) => (
          <div
            key={field}
            className="col-span-2 grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2"
          >
            <ConfidenceDot element={element} field={field} />
            <dt className="text-slate-500">{label}</dt>
            <dd className="min-w-0 break-words text-right text-slate-300" title={value}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-3">
        <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">Hazards</div>
        {element.hazards.length === 0 ? (
          <span className="text-[11px] text-slate-500">none recorded</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {element.hazards.map((hazard) => (
              <span
                key={hazard}
                className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300"
              >
                {hazard}
              </span>
            ))}
          </div>
        )}
        <p className="mt-1 text-[10px] leading-snug text-slate-600">
          Informational only - not a safety assessment.
        </p>
      </div>

      <button
        type="button"
        onClick={() => onAdd(element.symbol)}
        className="mt-3 w-full rounded-md border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20"
      >
        Add to workbench
      </button>
    </section>
  )
}
