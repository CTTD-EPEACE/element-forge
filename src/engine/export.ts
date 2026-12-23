/**
 * Run export and shareable permalink (EF-43).
 *
 * - JSON: manifest + full metrics + warnings (re-importable)
 * - CSV: one flat row per metric, warning or condition
 * - PNG: whatever the scene canvas can snapshot (browser only)
 * - Permalink: the manifest in the URL hash, deflate-compressed when the
 *   platform provides CompressionStream, URL-safe base64 otherwise
 *
 * Export -> import round-trips to the same manifest and run id, so a
 * permalink reproduces the identical result set (seed included).
 */

import type { RunManifest } from './manifest'
import { hashManifest, manifestFromJson, stableStringify } from './manifest'
import { FULL_DISCLAIMER, HAZARD_DISCLAIMER, ACCURACY_DISCLAIMER, SYNTHESIS_DISCLAIMER } from './disclaimers'
import type { EngineEvaluation } from './evaluate'
import type { Metric } from './types'

export const EXPORT_KIND = 'element-forge-run'
export const EXPORT_SCHEMA_VERSION = 1

export interface RunExport {
  kind: typeof EXPORT_KIND
  schemaVersion: number
  exportedAt: string
  runId: string
  manifest: RunManifest
  /** Safety / accuracy caveats that must travel with the data. */
  disclaimer: string
  evaluation: EngineEvaluation
}

export function buildRunExport(evaluation: EngineEvaluation): RunExport {
  return {
    kind: EXPORT_KIND,
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    runId: evaluation.runId,
    manifest: evaluation.manifest,
    disclaimer: FULL_DISCLAIMER,
    evaluation,
  }
}

export function exportToJson(evaluation: EngineEvaluation): string {
  return JSON.stringify(buildRunExport(evaluation), null, 2)
}

/** Parse an exported run, or null when it is not a valid export. */
export function importFromJson(json: string): RunExport | null {
  try {
    const value = JSON.parse(json) as Partial<RunExport>
    if (value.kind !== EXPORT_KIND || !value.manifest || !value.evaluation) return null
    const manifest = manifestFromJson(JSON.stringify(value.manifest))
    if (!manifest) return null
    return {
      kind: EXPORT_KIND,
      schemaVersion: value.schemaVersion ?? EXPORT_SCHEMA_VERSION,
      exportedAt: value.exportedAt ?? '',
      runId: hashManifest(manifest),
      manifest,
      disclaimer: typeof value.disclaimer === 'string' ? value.disclaimer : FULL_DISCLAIMER,
      evaluation: value.evaluation,
    }
  } catch {
    return null
  }
}

/* -------------------------------------------------------------------------- */
/* CSV                                                                        */
/* -------------------------------------------------------------------------- */

export function csvEscape(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

function flattenMetrics(evaluation: EngineEvaluation): { path: string; label: string; metric: Metric }[] {
  const rows: { path: string; label: string; metric: Metric }[] = []
  const add = (path: string, label: string, metric: Metric) => rows.push({ path, label, metric })

  for (const [key, value] of Object.entries(evaluation.thermodynamics.metrics)) {
    add(`thermodynamics.${key}`, `Thermodynamics ${key}`, value)
  }
  add('plausibility', 'Plausibility', evaluation.plausibility.plausibility)
  for (const [key, value] of Object.entries(evaluation.structure.metrics)) {
    add(`structure.${key}`, `Structure ${key}`, value)
  }
  add('material.density', 'Density', evaluation.material.densityGcm3)
  add('material.hardness', 'Hardness', evaluation.material.hardnessMohs)
  add('electronic.bandGap', 'Band gap', evaluation.electronic.bandGapEv)
  add('electronic.refractiveIndex', 'Refractive index', evaluation.electronic.refractiveIndex)
  add('electronic.absorptionEdge', 'Absorption edge', evaluation.electronic.absorptionEdgeNm)
  add('reactivity.index', 'Reactivity index', evaluation.reactivity.reactivityIndex)
  add('reactivity.corrosion', 'Corrosion resistance', evaluation.reactivity.corrosionResistance)
  add('reality.feasibility', 'Synthesis feasibility', evaluation.reality.synthesisFeasibility)
  add('reality.resources', 'Resource availability', evaluation.reality.resourceAvailability)
  return rows
}

/** Flat metric table: path,label,value,unit,confidence,source. */
export function exportToCsv(evaluation: EngineEvaluation): string {
  const lines: string[][] = [
    ['path', 'label', 'value', 'unit', 'confidence', 'source'],
    ['run', 'Run id', evaluation.runId, '', '', 'hashManifest'],
    ['formula', 'Formula', evaluation.formula, '', '', 'element mix'],
    ['conditions.temperatureK', 'Temperature', String(evaluation.conditions.temperatureK), 'K', 'derived', 'experiment conditions'],
    ['conditions.pressureKPa', 'Pressure', String(evaluation.conditions.pressureKPa), 'kPa', 'derived', 'experiment conditions'],
    ['conditions.durationS', 'Duration', String(evaluation.conditions.durationS), 's', 'derived', 'experiment conditions'],
    ['conditions.catalyst', 'Catalyst', evaluation.conditions.catalyst ?? 'none', '', 'derived', 'experiment conditions'],
    ['conditions.environment', 'Environment', evaluation.conditions.environment, '', 'derived', 'experiment conditions'],
    ['disclaimer.synthesis', 'Synthesis disclaimer', SYNTHESIS_DISCLAIMER, '', 'derived', 'EF-54'],
    ['disclaimer.accuracy', 'Accuracy disclaimer', ACCURACY_DISCLAIMER, '', 'derived', 'EF-54'],
    ['disclaimer.hazard', 'Hazard disclaimer', HAZARD_DISCLAIMER, '', 'derived', 'EF-54'],
  ]

  for (const { path, label, metric } of flattenMetrics(evaluation)) {
    lines.push([
      path,
      label,
      metric.value === null ? 'unknown' : String(metric.value),
      metric.unit,
      metric.confidence,
      metric.source,
    ])
  }
  for (const warning of evaluation.warnings) {
    lines.push([
      `warning.${warning.code}`,
      warning.title,
      warning.severity,
      '',
      'derived',
      warning.why,
    ])
  }

  return lines.map((row) => row.map(csvEscape).join(',')).join('\n')
}

/* -------------------------------------------------------------------------- */
/* PNG                                                                        */
/* -------------------------------------------------------------------------- */

/** Snapshot a WebGL canvas as a PNG data URL (null outside a real browser). */
export function canvasToPngDataUrl(canvas: HTMLCanvasElement | null): string | null {
  if (!canvas) return null
  try {
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

/**
 * Draw the disclaimer strip under a captured PNG so the exported image carries
 * the caveat too. Falls back to the original image when compositing is not
 * possible (e.g. no 2D canvas in this environment).
 */
export async function annotatePng(dataUrl: string, text: string): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return dataUrl
  try {
    // Without a 2D context (e.g. jsdom) there is nothing to composite onto.
    if (!document.createElement('canvas').getContext('2d')) return dataUrl

    const image = new Image()
    image.src = dataUrl
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('image load failed'))
    })

    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight + 48
    const context = canvas.getContext('2d')
    if (!context) return dataUrl

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0)
    context.fillStyle = '#0f172a'
    context.font = '14px sans-serif'
    context.fillText(text.slice(0, 170), 12, image.naturalHeight + 28)
    return canvas.toDataURL('image/png')
  } catch {
    return dataUrl
  }
}

/* -------------------------------------------------------------------------- */
/* Permalink                                                                  */
/* -------------------------------------------------------------------------- */

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const padded =
    text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4)
  const binary = atob(padded)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

function blobOf(bytes: Uint8Array): Blob {
  // The bytes always come from TextEncoder or base64 decoding (a plain ArrayBuffer).
  return new Blob([bytes as BlobPart])
}

async function readStream(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/**
 * Encode a manifest for the URL hash. Format: `z<base64url>` (deflate) when
 * CompressionStream exists, `u<base64url>` (plain) otherwise.
 */
export async function encodePermalink(manifest: RunManifest): Promise<string> {
  const bytes = encoder.encode(stableStringify(manifest))
  if (typeof CompressionStream === 'function') {
    try {
      const compressed = await readStream(
        blobOf(bytes).stream().pipeThrough(new CompressionStream('gzip')),
      )
      return `z${toBase64Url(compressed)}`
    } catch {
      // Fall through to the plain encoding when the platform cannot stream.
    }
  }
  return `u${toBase64Url(bytes)}`
}

export async function decodePermalink(encoded: string): Promise<RunManifest | null> {
  try {
    const mode = encoded[0]
    const payload = fromBase64Url(encoded.slice(1))
    let bytes = payload
    if (mode === 'z') {
      if (typeof DecompressionStream !== 'function') return null
      bytes = await readStream(
        blobOf(payload).stream().pipeThrough(new DecompressionStream('gzip')),
      )
    } else if (mode !== 'u') {
      return null
    }
    return manifestFromJson(decoder.decode(bytes))
  } catch {
    return null
  }
}

/** The hash fragment for a manifest, e.g. "#run=zH4sIA...". */
export async function permalinkHash(manifest: RunManifest): Promise<string> {
  return `#run=${await encodePermalink(manifest)}`
}

/** Read a manifest back out of a hash fragment (with or without "#run="). */
export async function manifestFromHash(hash: string): Promise<RunManifest | null> {
  const trimmed = hash.replace(/^#/, '')
  if (!trimmed.startsWith('run=')) return null
  return decodePermalink(trimmed.slice(4))
}

/** Save text as a file using a data URI (works without URL.createObjectURL). */
export function downloadText(
  filename: string,
  text: string,
  mime = 'text/plain',
): HTMLAnchorElement {
  const anchor = document.createElement('a')
  anchor.href = `data:${mime};charset=utf-8,${encodeURIComponent(text)}`
  anchor.download = filename
  anchor.click()
  return anchor
}
