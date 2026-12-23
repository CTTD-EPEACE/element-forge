import { heatColor, type HeatmapData } from './heatmapData'

interface FactorHeatmapProps {
  data: HeatmapData
  title?: string
}

/**
 * Element x outcome heatmap. It is a real table with the numeric value in every
 * cell, so the colour is an enhancement rather than the only channel.
 */
export default function FactorHeatmap({ data, title = 'Elements x outcome' }: FactorHeatmapProps) {
  if (data.rows.length === 0) return null

  return (
    <section
      aria-label={title}
      className="rounded-lg border border-slate-800 bg-slate-900/40 p-2"
    >
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
        {title}
      </h3>
      <table className="mt-1 w-full border-collapse text-[11px]">
        <thead>
          <tr>
            <th scope="col" className="px-1 py-0.5 text-left text-slate-400">
              Element
            </th>
            {data.columns.map((column) => (
              <th key={column.id} scope="col" className="px-1 py-0.5 text-slate-400">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, rowIndex) => (
            <tr key={row.id}>
              <th scope="row" className="px-1 py-0.5 text-left font-semibold text-slate-200">
                {row.label}
              </th>
              {data.columns.map((column, columnIndex) => {
                const value = data.values[rowIndex]?.[columnIndex] ?? 0
                return (
                  <td
                    key={column.id}
                    style={{
                      backgroundColor: heatColor(value),
                      color: value > 0.6 ? '#0f172a' : '#e2e8f0',
                    }}
                    title={`${row.label} / ${column.label}: ${Math.round(value * 100)}%`}
                    className="border border-slate-900 px-1 py-0.5 text-center tabular-nums"
                  >
                    {Math.round(value * 100)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
