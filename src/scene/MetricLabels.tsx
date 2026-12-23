import { Html } from '@react-three/drei'
import { useState } from 'react'
import type { MetricLabel } from './labels'

interface MetricLabelsProps {
  labels: MetricLabel[]
}

/** Billboarded metric labels with a click-to-open tooltip (EF-30). */
export default function MetricLabels({ labels }: MetricLabelsProps) {
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <>
      {labels.map((label) => (
        <Html
          key={label.id}
          position={label.position}
          center
          distanceFactor={9}
          zIndexRange={[20, 0]}
        >
          <button
            type="button"
            onClick={() => setOpenId((current) => (current === label.id ? null : label.id))}
            className="relative rounded-full border border-slate-600/60 bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-100 shadow"
          >
            <span className="text-slate-400">{label.symbol}</span> {label.text}
            {openId === label.id && (
              <span
                role="tooltip"
                className="absolute left-1/2 top-full z-50 mt-1 w-48 -translate-x-1/2 rounded border border-slate-700 bg-slate-900 p-2 text-left text-[10px] font-normal leading-snug text-slate-300 shadow-xl"
              >
                <strong className="block text-slate-100">
                  {label.symbol} · {label.group}
                </strong>
                <span className="block">value: {label.value}</span>
                <span className="block">confidence: {label.confidence}</span>
                <span className="block text-slate-500">source: {label.source}</span>
              </span>
            )}
          </button>
        </Html>
      ))}
    </>
  )
}
