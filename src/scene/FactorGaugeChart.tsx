import type { FactorGauge, FactorId } from './factorGauges'

const FACTOR_COLORS: Record<FactorId, string> = {
  energy: '#4477aa',
  resources: '#66ccee',
  conditions: '#ccbb44',
  stability: '#228833',
  safety: '#ee6677',
}

interface FactorGaugeChartProps {
  gauges: FactorGauge[]
  title?: string
}

/**
 * Radial gauges for the success / failure factors, a stacked weighted bar and
 * the text alternative. The limiting factor is marked with text and a dashed
 * ring - never colour alone.
 */
export default function FactorGaugeChart({
  gauges,
  title = 'Where it succeeds or falls',
}: FactorGaugeChartProps) {
  const limiting = gauges.find((gauge) => gauge.limiting)

  return (
    <section
      aria-label={title}
      className="rounded-lg border border-slate-800 bg-slate-900/40 p-2"
    >
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
        {title}
      </h3>

      <div className="mt-1 flex flex-wrap gap-1">
        {gauges.map((gauge) => (
          <RadialGauge key={gauge.id} gauge={gauge} />
        ))}
      </div>

      {limiting && (
        <p
          role="status"
          className="mt-1 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-200"
        >
          Falls here: <strong>{limiting.label}</strong> - {limiting.detail} (weighted shortfall{' '}
          {(limiting.weight * (1 - limiting.value)).toFixed(2)})
        </p>
      )}

      <StackedBar gauges={gauges} />

      <details className="mt-1 text-[11px] text-slate-400">
        <summary>Text alternative</summary>
        <table className="mt-1 w-full text-left">
          <thead>
            <tr>
              <th scope="col">Factor</th>
              <th scope="col">Value</th>
              <th scope="col">Weight</th>
              <th scope="col">Contribution</th>
              <th scope="col">Confidence</th>
              <th scope="col">Detail</th>
            </tr>
          </thead>
          <tbody>
            {gauges.map((gauge) => (
              <tr key={gauge.id}>
                <th scope="row">
                  {gauge.label}
                  {gauge.limiting ? ' (limiting)' : ''}
                </th>
                <td>{(gauge.value * 100).toFixed(0)}%</td>
                <td>{gauge.weight}</td>
                <td>{gauge.contribution.toFixed(2)}</td>
                <td>{gauge.confidence}</td>
                <td>{gauge.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

function RadialGauge({ gauge }: { gauge: FactorGauge }) {
  const radius = 26
  const circumference = 2 * Math.PI * radius
  const filled = circumference * gauge.value
  const percent = Math.round(gauge.value * 100)

  return (
    <figure
      className={`m-0 flex w-20 flex-col items-center gap-0.5 rounded-md p-1 ${
        gauge.limiting ? 'bg-rose-500/10 ring-1 ring-rose-500/60' : ''
      }`}
    >
      <svg
        viewBox="0 0 72 72"
        className="h-16 w-16"
        role="img"
        aria-label={`${gauge.label}: ${percent} percent${gauge.limiting ? ', limiting factor' : ''}`}
      >
        <circle cx="36" cy="36" r={radius} fill="none" stroke="#1e293b" strokeWidth="8" />
        <circle
          cx="36"
          cy="36"
          r={radius}
          fill="none"
          stroke="#38bdf8"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference - filled}`}
          strokeDashoffset={circumference / 4}
          className="transition-[stroke-dasharray] duration-700 motion-reduce:transition-none"
        />
        {gauge.limiting && (
          <circle
            cx="36"
            cy="36"
            r={radius + 6}
            fill="none"
            stroke="#f43f5e"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            className="animate-pulse motion-reduce:animate-none"
          />
        )}
        <text x="36" y="41" textAnchor="middle" fontSize="14" fontWeight="600" fill="#e2e8f0">
          {percent}
        </text>
      </svg>
      <figcaption className="text-center text-[11px] text-slate-400">
        {gauge.label}
        {gauge.limiting && <span className="block text-rose-300">limiting</span>}
      </figcaption>
    </figure>
  )
}

function StackedBar({ gauges }: { gauges: FactorGauge[] }) {
  const totalWeight = gauges.reduce((sum, gauge) => sum + gauge.weight, 0) || 1
  const score = gauges.reduce((sum, gauge) => sum + gauge.contribution, 0) / totalWeight

  return (
    <div className="mt-2">
      <div
        role="img"
        aria-label={`Weighted score ${(score * 100).toFixed(0)} percent`}
        className="flex h-3 overflow-hidden rounded-full bg-slate-800"
      >
        {gauges.map((gauge) => (
          <div
            key={gauge.id}
            title={`${gauge.label} ${(gauge.value * 100).toFixed(0)}%`}
            style={{
              width: `${((gauge.weight * gauge.value) / totalWeight) * 100}%`,
              backgroundColor: FACTOR_COLORS[gauge.id],
            }}
          />
        ))}
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        Weighted score {(score * 100).toFixed(0)}% ·{' '}
        {gauges.map((gauge) => `${gauge.label} ${gauge.weight}`).join(', ')}
      </p>
    </div>
  )
}
