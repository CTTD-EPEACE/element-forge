import type { Element } from '../data/element'
import { shellCounts } from './shells'

/** 2D shell preview used when WebGL is unavailable. */
export default function Atom2D({
  element,
  onRetry,
}: {
  element: Element | null
  onRetry?: () => void
}) {
  if (!element) {
    return <p className="text-xs text-slate-500">Select an element to preview it.</p>
  }

  const shells = shellCounts(element)
  const centre = 60
  const gap = shells.length > 1 ? Math.min(7, 38 / (shells.length - 1)) : 0

  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center">
      <svg
        viewBox="0 0 120 120"
        className="h-28 w-28"
        role="img"
        aria-label={`${element.name}: 2D shell diagram, ${shells.join(', ')} electrons per shell`}
      >
        {shells.map((count, shellIndex) => {
          const radius = 14 + shellIndex * gap
          return (
            <g key={shellIndex}>
              <circle cx={centre} cy={centre} r={radius} fill="none" stroke="#334155" strokeWidth="0.8" />
              {Array.from({ length: count }, (_, electronIndex) => {
                const angle = (electronIndex / count) * Math.PI * 2 - Math.PI / 2
                return (
                  <circle
                    key={electronIndex}
                    cx={centre + Math.cos(angle) * radius}
                    cy={centre + Math.sin(angle) * radius}
                    r="1.5"
                    fill="#38bdf8"
                  />
                )
              })}
            </g>
          )
        })}
        <circle cx={centre} cy={centre} r="9" fill={element.cpkColor} />
        <text
          x={centre}
          y={centre + 2.6}
          textAnchor="middle"
          fontSize="7"
          fontWeight="600"
          fill="#0f172a"
        >
          {element.symbol}
        </text>
      </svg>
      <p className="text-[11px] leading-snug text-slate-500">
        2D shell preview - WebGL is disabled in this browser, so the 3D atom
        cannot render.
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md border border-slate-300 px-2 py-0.5 text-[11px] text-slate-500 transition hover:border-sky-400 hover:text-sky-700"
        >
          Try 3D anyway
        </button>
      )}
    </div>
  )
}
