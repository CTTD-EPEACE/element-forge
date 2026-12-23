import { useState } from 'react'
import type { EngineEvaluation } from '../engine/evaluate'
import { SYNTHESIS_DISCLAIMER } from '../engine/disclaimers'
import {
  annotatePng,
  canvasToPngDataUrl,
  downloadText,
  exportToCsv,
  exportToJson,
  manifestFromHash,
  permalinkHash,
} from '../engine/export'
import type { RunManifest } from '../engine/manifest'

interface ExportPanelProps {
  evaluation: EngineEvaluation
  /** Restore an imported manifest into the workbench. */
  onRestore: (manifest: RunManifest) => void
}

/** JSON / CSV / PNG export, permalink generation and restore (EF-43). */
export default function ExportPanel({ evaluation, onRestore }: ExportPanelProps) {
  const [permalink, setPermalink] = useState('')
  const [importText, setImportText] = useState('')
  const [message, setMessage] = useState('')
  const base = `element-forge-${evaluation.runId}`

  async function generatePermalink() {
    const hash = await permalinkHash(evaluation.manifest)
    setPermalink(hash)
    setMessage('Permalink generated from the current manifest.')
  }

  async function copyPermalink() {
    try {
      await navigator.clipboard?.writeText(permalink)
      setMessage('Permalink copied.')
    } catch {
      setMessage('Clipboard unavailable - select and copy the permalink text.')
    }
  }

  async function restore() {
    const manifest = await manifestFromHash(importText.trim())
    if (!manifest) {
      setMessage('That is not a valid Element Forge permalink.')
      return
    }
    onRestore(manifest)
    setMessage(
      `Restored ${manifest.inputs.entries
        .map((entry) => `${entry.symbol}${entry.count > 1 ? entry.count : ''}`)
        .join('')} at ${manifest.conditions.temperatureK} K.`,
    )
  }

  async function exportPng() {
    const canvas =
      document.querySelector<HTMLCanvasElement>('[data-capture="structure"] canvas') ??
      document.querySelector<HTMLCanvasElement>('canvas')
    const dataUrl = canvasToPngDataUrl(canvas)
    if (!dataUrl) {
      setMessage('No WebGL scene to capture in this environment.')
      return
    }
    const annotated = await annotatePng(dataUrl, SYNTHESIS_DISCLAIMER)
    const anchor = document.createElement('a')
    anchor.href = annotated
    anchor.download = `${base}.png`
    anchor.click()
    setMessage(
      annotated === dataUrl
        ? 'Scene captured as PNG (the disclaimer could not be drawn in).'
        : 'Scene captured as PNG with the disclaimer.',
    )
  }

  return (
    <section
      aria-label="Export run"
      className="rounded-lg border border-slate-300 bg-white p-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          Export run
        </h3>
        <span className="text-[11px] text-slate-500">
          run {evaluation.runId} · engine {evaluation.manifest.engineVersion} · dataset{' '}
          {evaluation.manifest.datasetVersion}
        </span>
      </div>

      <div role="group" aria-label="Export formats" className="mt-1 flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => downloadText(`${base}.json`, exportToJson(evaluation), 'application/json')}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Export JSON
        </button>
        <button
          type="button"
          onClick={() => downloadText(`${base}.csv`, exportToCsv(evaluation), 'text/csv')}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Export CSV
        </button>
        <button
          type="button"
          onClick={() => void exportPng()}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Capture PNG
        </button>
        <button
          type="button"
          onClick={() => void generatePermalink()}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Generate permalink
        </button>
      </div>

      {permalink && (
        <div className="mt-1 flex gap-1">
          <input
            aria-label="Permalink"
            readOnly
            value={permalink}
            className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] text-slate-700"
            onFocus={(event) => event.target.select()}
          />
          <button
            type="button"
            onClick={() => void copyPermalink()}
            className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
          >
            Copy
          </button>
        </div>
      )}

      <div className="mt-1 flex gap-1">
        <input
          aria-label="Import permalink"
          placeholder="#run=..."
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
          className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] text-slate-700"
        />
        <button
          type="button"
          onClick={() => void restore()}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Restore run
        </button>
      </div>

      {message && (
        <p aria-live="polite" className="mt-1 text-[11px] text-slate-500">
          {message}
        </p>
      )}
    </section>
  )
}
