/**
 * Run manifest and run id (EF-39, used by EF-43 / EF-44).
 *
 * The manifest is everything that determines a run: inputs, conditions,
 * options, seed and the engine / dataset versions. Its stable hash is the
 * `runId`, so the same manifest always reproduces the same run.
 */

import { elementDataset } from '../data/elements'
import { resolveConditions, type ExperimentConditions } from './conditions'
import { normalizeMix, type ElementMix } from './mix'
import type { EngineOptions } from './types'
import { ENGINE_VERSION } from './version'

export interface RunManifest {
  inputs: ElementMix
  conditions: ExperimentConditions
  options: EngineOptions
  seed: number
  engineVersion: string
  datasetVersion: string
}

/** Deterministic JSON: object keys sorted, `undefined` dropped. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`)
  return `{${entries.join(',')}}`
}

export function createManifest(
  mix: ElementMix,
  conditions: Partial<ExperimentConditions> = {},
  options: EngineOptions = {},
): RunManifest {
  // Conditions live in their own field; do not duplicate them in options.
  const restOptions = { ...options }
  delete restOptions.conditions

  return {
    inputs: normalizeMix(mix),
    conditions: resolveConditions(conditions),
    options: restOptions,
    seed: options.seed ?? 0,
    engineVersion: ENGINE_VERSION,
    datasetVersion: elementDataset.version,
  }
}

/** 8-hex-character run id: FNV-1a over the stable manifest JSON. */
export function hashManifest(manifest: RunManifest): string {
  const text = stableStringify(manifest)
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function manifestToJson(manifest: RunManifest): string {
  return JSON.stringify(manifest)
}

/** Parse an exported manifest, or null when it is not a valid manifest. */
export function manifestFromJson(json: string): RunManifest | null {
  try {
    const value = JSON.parse(json) as Partial<RunManifest>
    if (
      !value ||
      typeof value !== 'object' ||
      !value.inputs ||
      !Array.isArray(value.inputs.entries) ||
      !value.conditions ||
      typeof value.seed !== 'number' ||
      typeof value.engineVersion !== 'string' ||
      typeof value.datasetVersion !== 'string'
    ) {
      return null
    }
    return {
      inputs: normalizeMix(value.inputs),
      conditions: resolveConditions(value.conditions),
      options: value.options ?? {},
      seed: value.seed,
      engineVersion: value.engineVersion,
      datasetVersion: value.datasetVersion,
    }
  } catch {
    return null
  }
}
