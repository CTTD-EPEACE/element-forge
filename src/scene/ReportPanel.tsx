import { useMemo, useState } from 'react'
import type { EngineEvaluation } from '../engine/evaluate'
import { canvasToPngDataUrl, downloadText } from '../engine/export'
import { buildMarkdownReport, printReport } from '../engine/report'

interface ReportPanelProps {
  evaluation: EngineEvaluation
  /** Optional extra evaluations (e.g. a ranked set) to include in the report. */
  results?: EngineEvaluation[]
}

/** Markdown / PDF report with an optional scene snapshot (EF-47). */
export default function ReportPanel({ evaluation, results }: ReportPanelProps) {
  const [sceneImage, setSceneImage] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const all = useMemo(
    () => (results && results.length > 0 ? results : [evaluation]),
    [results, evaluation],
  )
  const markdown = useMemo(
    () =>
      buildMarkdownReport({
        results: all,
        manifest: evaluation.manifest,
        sceneImage,
      }),
    [all, evaluation, sceneImage],
  )

  function captureScene() {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-capture="structure"] canvas')
    const dataUrl = canvasToPngDataUrl(canvas)
    if (!dataUrl) {
      setMessage('No WebGL scene to capture in this environment.')
      return
    }
    setSceneImage(dataUrl)
    setMessage('Scene captured into the report.')
  }

  return (
    <section
      aria-label="Report"
      className="rounded-lg border border-slate-300 bg-white p-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          Report
        </h3>
        <span className="text-[11px] text-slate-500">
          {all.length} result{all.length === 1 ? '' : 's'} · run {evaluation.runId}
        </span>
      </div>

      <div role="group" aria-label="Report actions" className="mt-1 flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => downloadText('element-forge-report.md', markdown, 'text/markdown')}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Download Markdown
        </button>
        <button
          type="button"
          onClick={() =>
            setMessage(
              printReport({
                results: all,
                manifest: evaluation.manifest,
                sceneImage,
              })
                ? 'Print view opened - choose "Save as PDF".'
                : 'The print window was blocked by the browser.',
            )
          }
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Print / Save as PDF
        </button>
        <button
          type="button"
          onClick={captureScene}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Capture scene
        </button>
        {sceneImage && (
          <button
            type="button"
            onClick={() => setSceneImage(null)}
            className="rounded-full border border-slate-300 px-2 py-0.5 text-[11] text-slate-700 hover:border-slate-400"
          >
            Remove scene
          </button>
        )}
      </div>

      <pre
        aria-label="Report preview"
        className="mt-1 max-h-64 overflow-auto rounded border border-slate-200 bg-slate-50 p-2 text-[11px] leading-snug text-slate-700"
      >
        {markdown}
      </pre>

      {message && (
        <p aria-live="polite" className="mt-1 text-[11px] text-slate-500">
          {message}
        </p>
      )}
    </section>
  )
}
