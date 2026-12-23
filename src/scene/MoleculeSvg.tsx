/**
 * 2D SVG molecule view (EF-33).
 *
 * The fallback when WebGL is unavailable or reduced motion is requested. It
 * draws the same bond graph as the 3D scene - element symbols, oxidation
 * charges and bond orders - using only SVG, with no three.js dependency.
 *
 * The 3D layout is projected onto its two highest-variance axes so flat
 * molecules do not collapse to a line.
 */

import { useMemo, useRef } from 'react'
import { formatOxidationState } from '../engine/oxidation'
import type { SceneGraph } from './graph'
import { colorForElement, type PaletteId } from './palettes'
import { bestProjectionAxes, contrastText, svgToDataUri } from './svgUtils'

interface MoleculeSvgProps {
  graph: SceneGraph
  palette?: PaletteId
  width?: number
  height?: number
  title?: string
  downloadable?: boolean
  /** Element symbols to ring in yellow (atoms named by a warning). */
  warnedAtoms?: string[]
}

type Point = [number, number]

export default function MoleculeSvg({
  graph,
  palette = 'cpk',
  width = 340,
  height = 200,
  title = 'Molecule',
  downloadable = true,
  warnedAtoms = [],
}: MoleculeSvgProps) {
  const svgRef = useRef<SVGSVGElement>(null)

  const layout = useMemo(() => {
    if (graph.atoms.length === 0) return null
    const axes = bestProjectionAxes(graph.atoms.map((atom) => atom.position))
    const raw = new Map<string, Point>(
      graph.atoms.map((atom) => [atom.id, [atom.position[axes[0]], atom.position[axes[1]]]]),
    )
    const points = [...raw.values()]
    const xs = points.map((point) => point[0])
    const ys = points.map((point) => point[1])
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    const padding = 26
    const spanX = Math.max(maxX - minX, 0.001)
    const spanY = Math.max(maxY - minY, 0.001)
    const scale = Math.min((width - padding * 2) / spanX, (height - padding * 2) / spanY)
    const toScreen = ([x, y]: Point): Point => [
      padding + (x - minX) * scale,
      height - padding - (y - minY) * scale,
    ]
    return { positions: new Map([...raw].map(([id, point]) => [id, toScreen(point)])), scale }
  }, [graph, width, height])

  const titleId = 'molecule-svg-title'

  return (
    <div className="flex h-full flex-col">
      <svg
        ref={svgRef}
        role="img"
        aria-labelledby={titleId}
        viewBox={`0 0 ${width} ${height}`}
        className="h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <title id={titleId}>{title}</title>
        <rect width={width} height={height} fill="#020617" />

        {!layout ? (
          <text x={width / 2} y={height / 2} textAnchor="middle" fill="#64748b" fontSize={12}>
            Nothing to draw
          </text>
        ) : (
          <>
            {graph.bonds.map((bond) => {
              const from = layout.positions.get(bond.from)
              const to = layout.positions.get(bond.to)
              if (!from || !to) return null
              const dx = to[0] - from[0]
              const dy = to[1] - from[1]
              const length = Math.max(Math.hypot(dx, dy), 0.001)
              const nx = -dy / length
              const ny = dx / length
              const lines = Math.min(3, Math.max(1, Math.round(bond.order)))
              const offsets = lines === 1 ? [0] : lines === 2 ? [-3, 3] : [-5, 0, 5]
              return (
                <g key={bond.id}>
                  {offsets.map((offset) => (
                    <line
                      key={offset}
                      x1={from[0] + nx * offset}
                      y1={from[1] + ny * offset}
                      x2={to[0] + nx * offset}
                      y2={to[1] + ny * offset}
                      stroke="#94a3b8"
                      strokeWidth={2}
                      strokeDasharray={bond.dashed ? '4 3' : undefined}
                    />
                  ))}
                  {bond.order !== 1 && (
                    <text
                      x={(from[0] + to[0]) / 2}
                      y={(from[1] + to[1]) / 2 - 6}
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize={11}
                    >
                      {bond.order}
                    </text>
                  )}
                </g>
              )
            })}

            {graph.atoms.map((atom) => {
              const point = layout.positions.get(atom.id)
              if (!point) return null
              const radius = 8 + atom.radius * 9
              const color = colorForElement(atom.element, palette)
              return (
                <g key={atom.id}>
                  <circle cx={point[0]} cy={point[1]} r={radius} fill={color} stroke="#0f172a" strokeWidth={1} />
                  {warnedAtoms.includes(atom.symbol) && (
                    <circle
                      cx={point[0]}
                      cy={point[1]}
                      r={radius + 3}
                      fill="none"
                      stroke="#facc15"
                      strokeWidth={1.5}
                      strokeDasharray="3 2"
                    />
                  )}
                  <text
                    x={point[0]}
                    y={point[1] + 3}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={600}
                    fill={contrastText(color)}
                  >
                    {atom.symbol}
                  </text>
                  {atom.oxidationState !== null && atom.oxidationState !== 0 && (
                    <text
                      x={point[0] + radius * 0.8}
                      y={point[1] - radius * 0.8}
                      textAnchor="start"
                      fontSize={11}
                      fill="#e2e8f0"
                    >
                      {formatOxidationState(atom.oxidationState)}
                    </text>
                  )}
                </g>
              )
            })}
          </>
        )}
      </svg>

      {downloadable && (
        <button
          type="button"
          className="mt-1 self-end rounded-full border border-slate-700 px-2 py-0.5 text-[11px] text-slate-400 hover:border-slate-500 hover:text-slate-200"
          onClick={() => {
            if (!svgRef.current) return
            const markup = new XMLSerializer().serializeToString(svgRef.current)
            const anchor = document.createElement('a')
            anchor.href = svgToDataUri(markup)
            anchor.download = `${title.replace(/\s+/g, '-').toLowerCase()}.svg`
            anchor.click()
          }}
        >
          Download SVG
        </button>
      )}
    </div>
  )
}
