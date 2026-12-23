/**
 * Session history log (EF-44).
 *
 * Records runs (timestamp, summary, thumbnail, manifest) in localStorage:
 *
 * - newest first, deduped by run id,
 * - bounded to HISTORY_LIMIT entries; older runs are evicted,
 * - if the quota is exceeded the oldest half is dropped and saved instead,
 * - a run restores exactly (same manifest -> same run id),
 * - the whole log can be exported / imported as JSON.
 */

import type { EngineEvaluation } from './evaluate'
import { manifestFromJson, type RunManifest } from './manifest'

export const HISTORY_STORAGE_KEY = 'element-forge:history:v1'
/** Hard cap on stored runs. Oldest entries are evicted first. */
export const HISTORY_LIMIT = 25

export interface HistoryEntry {
  /** Equals the run id; a run is stored once. */
  id: string
  runId: string
  /** ISO timestamp of when it was recorded. */
  timestamp: string
  summary: string
  /** Small data URL (SVG by default), or null. */
  thumbnail: string | null
  manifest: RunManifest
}

/** The subset of Storage the history needs (localStorage in the app). */
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function defaultStorage(): StorageLike | null {
  return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
}

/** Tiny deterministic SVG thumbnail: element colour disc + formula. */
export function summaryThumbnail(evaluation: EngineEvaluation): string {
  const color = evaluation.electronic.color.hex
  const formula = evaluation.formula
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">` +
    `<rect width="64" height="64" rx="8" fill="#0f172a"/>` +
    `<circle cx="32" cy="26" r="14" fill="${color}"/>` +
    `<text x="32" y="56" font-size="11" text-anchor="middle" fill="#e2e8f0" font-family="sans-serif">${formula}</text>` +
    `</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function createHistoryEntry(
  evaluation: EngineEvaluation,
  { timestamp = new Date().toISOString(), thumbnail }: { timestamp?: string; thumbnail?: string | null } = {},
): HistoryEntry {
  const plausibility = evaluation.plausibility.plausibility.value
  return {
    id: evaluation.runId,
    runId: evaluation.runId,
    timestamp,
    summary: `${evaluation.formula} · ${evaluation.material.materialClass.value} · plausibility ${
      plausibility === null ? 'unknown' : plausibility.toFixed(2)
    }`,
    thumbnail: thumbnail === undefined ? summaryThumbnail(evaluation) : thumbnail,
    manifest: evaluation.manifest,
  }
}

/** Prepend, dedupe by run id and evict beyond the limit. */
export function addHistoryEntry(
  entries: HistoryEntry[],
  entry: HistoryEntry,
  limit = HISTORY_LIMIT,
): HistoryEntry[] {
  return [entry, ...entries.filter((item) => item.runId !== entry.runId)].slice(0, limit)
}

function parseEntry(value: unknown): HistoryEntry | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Partial<HistoryEntry>
  if (typeof item.runId !== 'string' || typeof item.timestamp !== 'string') return null
  const manifest = item.manifest ? manifestFromJson(JSON.stringify(item.manifest)) : null
  if (!manifest) return null
  return {
    id: item.runId,
    runId: item.runId,
    timestamp: item.timestamp,
    summary: typeof item.summary === 'string' ? item.summary : '',
    thumbnail: typeof item.thumbnail === 'string' ? item.thumbnail : null,
    manifest,
  }
}

export function loadHistory(storage: StorageLike | null = defaultStorage()): HistoryEntry[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .flatMap((item) => {
        const entry = parseEntry(item)
        return entry ? [entry] : []
      })
      .slice(0, HISTORY_LIMIT)
  } catch {
    return []
  }
}

/**
 * Persist the log and return what actually got stored. On a quota error the
 * oldest half is dropped (documented bounded eviction) and saved instead.
 */
export function saveHistory(
  entries: HistoryEntry[],
  storage: StorageLike | null = defaultStorage(),
): HistoryEntry[] {
  if (!storage) return entries
  for (const attempt of [entries, entries.slice(0, Math.floor(entries.length / 2)), []]) {
    try {
      storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(attempt))
      return attempt
    } catch {
      // Quota exceeded - try a smaller set.
    }
  }
  return []
}

export function clearHistory(storage: StorageLike | null = defaultStorage()): void {
  storage?.removeItem(HISTORY_STORAGE_KEY)
}

/** Export the whole log as versioned JSON. */
export function exportHistory(entries: HistoryEntry[]): string {
  return JSON.stringify({ version: 1, entries }, null, 2)
}

export function importHistory(json: string): HistoryEntry[] | null {
  try {
    const parsed = JSON.parse(json) as { version?: number; entries?: unknown[] }
    if (!parsed || !Array.isArray(parsed.entries)) return null
    return parsed.entries
      .flatMap((item) => {
        const entry = parseEntry(item)
        return entry ? [entry] : []
      })
      .slice(0, HISTORY_LIMIT)
  } catch {
    return null
  }
}
