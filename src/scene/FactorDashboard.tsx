import { useMemo } from 'react'
import type { EngineEvaluation } from '../engine/evaluate'
import { buildFactorGauges } from './factorGauges'
import { elementFactorHeatmap } from './heatmapData'
import FactorGaugeChart from './FactorGaugeChart'
import FactorHeatmap from './FactorHeatmap'

/** Weighted success/failure view for one evaluation (EF-66). */
export default function FactorDashboard({ evaluation }: { evaluation: EngineEvaluation }) {
  const gauges = useMemo(() => buildFactorGauges(evaluation), [evaluation])
  const heatmap = useMemo(() => elementFactorHeatmap(evaluation), [evaluation])

  return (
    <div className="space-y-2">
      <FactorGaugeChart gauges={gauges} />
      <FactorHeatmap data={heatmap} />
    </div>
  )
}
