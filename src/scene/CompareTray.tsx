import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import { buildCompareTable, MAX_COMPARE } from '../engine/compare'
import type { EngineEvaluation } from '../engine/evaluate'
import AtomInstances from './AtomInstances'
import BondInstances from './BondInstances'
import { SCENE_GL } from './canvasOptions'
import { buildSceneGraph } from './graph'
import { atomInstances, bondSegments } from './instancing'
import { forceLayout } from './layout'
import { supportsWebGL } from './webgl'

interface CompareTrayProps {
  pins: EngineEvaluation[]
  onRemove: (runId: string) => void
  onMove: (runId: string, direction: -1 | 1) => void
}

/** Side-by-side scenes plus a metric table for 2-4 pinned results (EF-41). */
export default function CompareTray({ pins, onRemove, onMove }: CompareTrayProps) {
  const [sharedCamera, setSharedCamera] = useState(true)
  const webgl = useMemo(() => supportsWebGL(), [])
  const table = useMemo(() => buildCompareTable(pins), [pins])
  const graphs = useMemo(
    () => pins.map((pin) => forceLayout(buildSceneGraph(pin), { seed: 1, iterations: 60 })),
    [pins],
  )

  if (pins.length === 0) {
    return (
      <p className="text-[11px] text-slate-500">
        Pin 2-4 results from the workbench to compare them here.
      </p>
    )
  }

  return (
    <section
      aria-label="Compare results"
      className="rounded-lg border border-slate-300 bg-white p-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          Compare ({pins.length}/{MAX_COMPARE})
        </h3>
        <label className="flex items-center gap-1 text-[11px] text-slate-500">
          <input
            type="checkbox"
            checked={sharedCamera}
            onChange={(event) => setSharedCamera(event.target.checked)}
          />
          Synchronized camera
        </label>
      </div>

      <ol aria-label="Pinned results" className="mt-1 flex flex-wrap gap-1">
        {pins.map((pin, index) => (
          <li
            key={pin.runId}
            className="flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 py-0.5 pl-2 pr-1 text-[11px] text-slate-800"
          >
            <span className="font-semibold">{pin.formula}</span>
            <span className="text-slate-500">#{pin.runId}</span>
            <button
              type="button"
              aria-label={`Move ${pin.formula} left`}
              disabled={index === 0}
              onClick={() => onMove(pin.runId, -1)}
              className="rounded px-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
            >
              ←
            </button>
            <button
              type="button"
              aria-label={`Move ${pin.formula} right`}
              disabled={index === pins.length - 1}
              onClick={() => onMove(pin.runId, 1)}
              className="rounded px-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
            >
              →
            </button>
            <button
              type="button"
              aria-label={`Remove ${pin.formula}`}
              onClick={() => onRemove(pin.runId)}
              className="rounded px-1 text-slate-500 hover:bg-slate-200 hover:text-rose-600"
            >
              ×
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-1 h-40 overflow-hidden rounded-md bg-slate-950/60">
        {!webgl ? (
          <div
            role="img"
            aria-label="Compare summary"
            className="flex h-full flex-col justify-center gap-1 p-3 text-[11px] text-slate-400"
          >
            <p>WebGL unavailable - text summary</p>
            {pins.map((pin) => (
              <p key={pin.runId}>
                {pin.formula}: plausibility {pin.plausibility.plausibility.value?.toFixed(2)} · ΔH{' '}
                {pin.thermodynamics.metrics.enthalpyKjMol.value ?? '?'} kJ/mol
              </p>
            ))}
          </div>
        ) : sharedCamera ? (
          <Canvas gl={SCENE_GL} camera={{ position: [0, 1.5, 10], fov: 45 }} dpr={[1, 2]}>
            <ambientLight intensity={0.5} />
            <directionalLight position={[4, 6, 4]} intensity={1.3} />
            {graphs.map((graph, index) => (
              <group key={pins[index].runId} position={[(index - (graphs.length - 1) / 2) * 4, 0, 0]}>
                <AtomInstances atoms={atomInstances(graph)} segments={12} outline={false} />
                <BondInstances bonds={bondSegments(graph)} radialSegments={6} />
              </group>
            ))}
            <OrbitControls enablePan={false} autoRotate autoRotateSpeed={0.4} />
          </Canvas>
        ) : (
          <div className="grid h-full grid-cols-2 gap-1 p-1">
            {graphs.map((graph, index) => (
              <div key={pins[index].runId} className="h-full overflow-hidden rounded bg-white">
                <Canvas gl={SCENE_GL} camera={{ position: [0, 0, 8], fov: 45 }} dpr={[1, 1.5]}>
                  <ambientLight intensity={0.5} />
                  <directionalLight position={[4, 6, 4]} intensity={1.2} />
                  <AtomInstances atoms={atomInstances(graph)} segments={10} outline={false} />
                  <BondInstances bonds={bondSegments(graph)} radialSegments={6} />
                  <OrbitControls enablePan={false} />
                </Canvas>
              </div>
            ))}
          </div>
        )}
      </div>

      <table className="mt-1 w-full border-collapse text-[11px]">
        <caption className="sr-only">Metric comparison with per-pin deltas</caption>
        <thead>
          <tr>
            <th scope="col" className="px-1 py-0.5 text-left text-slate-500">
              Metric
            </th>
            {pins.map((pin) => (
              <th key={pin.runId} scope="col" className="px-1 py-0.5 text-slate-500">
                {pin.formula}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.map((row) => (
            <tr key={row.id} className="border-t border-slate-300">
              <th scope="row" className="px-1 py-0.5 text-left font-normal text-slate-700">
                {row.label}
                {row.unit ? ` (${row.unit})` : ''}
              </th>
              {row.values.map((value, index) => (
                <td
                  key={index}
                  className={`px-1 py-0.5 tabular-nums ${
                    row.bestIndex === index
                      ? 'text-emerald-700'
                      : row.worstIndex === index
                        ? 'text-rose-600'
                        : 'text-slate-500'
                  }`}
                >
                  {value ?? 'unknown'}
                  {row.bestIndex === index && <span className="ml-1 text-[11px]">best</span>}
                  {row.worstIndex === index && <span className="ml-1 text-[11px]">worst</span>}
                  {row.deltas[index] !== null && row.deltas[index] !== 0 && (
                    <span className="block text-[11px] text-slate-500">
                      Δ {row.deltas[index]! > 0 ? '+' : ''}
                      {row.deltas[index]}
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
