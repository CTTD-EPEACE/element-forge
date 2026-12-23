/**
 * Collections: named groups of saved runs (EF-46).
 *
 * Local-first (localStorage), versioned JSON for import / export, bounded so a
 * long research session cannot grow without limit:
 *
 * - at most MAX_COLLECTIONS collections,
 * - at most MAX_ITEMS_PER_COLLECTION runs each, deduped by run id,
 * - import validates every manifest and drops invalid items.
 */

import type { StorageLike } from './history'
import { hashManifest, manifestFromJson, type RunManifest } from './manifest'

export const COLLECTIONS_STORAGE_KEY = 'element-forge:collections:v1'
export const COLLECTIONS_SCHEMA_VERSION = 1
export const MAX_COLLECTIONS = 20
export const MAX_ITEMS_PER_COLLECTION = 100

export interface CollectionItem {
  /** Run id of the saved manifest. */
  runId: string
  /** ISO timestamp when it was added. */
  addedAt: string
  /** Short display label, e.g. "H2O". */
  label: string
  manifest: RunManifest
}

export interface Collection {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  items: CollectionItem[]
}

export interface CollectionsFile {
  version: number
  collections: Collection[]
}

function defaultStorage(): StorageLike | null {
  return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
}

function newId(prefix: string, now: string): string {
  return `${prefix}-${now.replace(/\D/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 8)}`
}

export function createCollection(
  name: string,
  { id, now = new Date().toISOString() }: { id?: string; now?: string } = {},
): Collection {
  return {
    id: id ?? newId('col', now),
    name: name.trim() || 'Untitled collection',
    createdAt: now,
    updatedAt: now,
    items: [],
  }
}

/** Add a run (deduped by run id, newest first, bounded). */
export function addItem(
  collection: Collection,
  manifest: RunManifest,
  label: string,
  { now = new Date().toISOString() }: { now?: string } = {},
): Collection {
  const runId = hashManifest(manifest)
  if (collection.items.some((item) => item.runId === runId)) return collection
  return {
    ...collection,
    updatedAt: now,
    items: [{ runId, addedAt: now, label, manifest }, ...collection.items].slice(
      0,
      MAX_ITEMS_PER_COLLECTION,
    ),
  }
}

export function removeItem(collection: Collection, runId: string): Collection {
  return { ...collection, items: collection.items.filter((item) => item.runId !== runId) }
}

export function renameCollection(
  collection: Collection,
  name: string,
  { now = new Date().toISOString() }: { now?: string } = {},
): Collection {
  return { ...collection, name: name.trim() || collection.name, updatedAt: now }
}

/** Run id of a manifest, matching the engine's `runId`. */
function manifestRunId(manifest: RunManifest): string {
  return hashManifest(manifest)
}

function parseCollection(value: unknown): Collection | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Partial<Collection>
  if (typeof item.id !== 'string' || typeof item.name !== 'string' || !Array.isArray(item.items)) {
    return null
  }

  const items = item.items
    .flatMap((raw) => {
      if (!raw || typeof raw !== 'object') return []
      const entry = raw as Partial<CollectionItem>
      const manifest = entry.manifest ? manifestFromJson(JSON.stringify(entry.manifest)) : null
      if (!manifest) return []
      return [
        {
          runId: typeof entry.runId === 'string' ? entry.runId : manifestRunId(manifest),
          addedAt: typeof entry.addedAt === 'string' ? entry.addedAt : '',
          label: typeof entry.label === 'string' ? entry.label : '',
          manifest,
        },
      ]
    })
    .slice(0, MAX_ITEMS_PER_COLLECTION)

  return {
    id: item.id,
    name: item.name,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
    items,
  }
}

export function loadCollections(storage: StorageLike | null = defaultStorage()): Collection[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(COLLECTIONS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as { version?: number; collections?: unknown[] }
    if (parsed.version !== COLLECTIONS_SCHEMA_VERSION || !Array.isArray(parsed.collections)) {
      return []
    }
    return parsed.collections
      .flatMap((item) => {
        const collection = parseCollection(item)
        return collection ? [collection] : []
      })
      .slice(0, MAX_COLLECTIONS)
  } catch {
    return []
  }
}

/** Persist and return what was actually stored (bounded). */
export function saveCollections(
  collections: Collection[],
  storage: StorageLike | null = defaultStorage(),
): Collection[] {
  const bounded = collections.slice(0, MAX_COLLECTIONS)
  if (!storage) return bounded
  const file: CollectionsFile = { version: COLLECTIONS_SCHEMA_VERSION, collections: bounded }
  try {
    storage.setItem(COLLECTIONS_STORAGE_KEY, JSON.stringify(file))
    return bounded
  } catch {
    // Quota exceeded: keep only the newest collection.
    const reduced = bounded.slice(0, 1)
    try {
      storage.setItem(
        COLLECTIONS_STORAGE_KEY,
        JSON.stringify({ version: COLLECTIONS_SCHEMA_VERSION, collections: reduced }),
      )
      return reduced
    } catch {
      return []
    }
  }
}

export function exportCollections(collections: Collection[]): string {
  const file: CollectionsFile = {
    version: COLLECTIONS_SCHEMA_VERSION,
    collections: collections.slice(0, MAX_COLLECTIONS),
  }
  return JSON.stringify(file, null, 2)
}

/** Validate and import an exported file; null when it is not a valid file. */
export function importCollections(json: string): Collection[] | null {
  try {
    const parsed = JSON.parse(json) as { version?: number; collections?: unknown[] }
    if (parsed.version !== COLLECTIONS_SCHEMA_VERSION || !Array.isArray(parsed.collections)) {
      return null
    }
    return parsed.collections
      .flatMap((item) => {
        const collection = parseCollection(item)
        return collection ? [collection] : []
      })
      .slice(0, MAX_COLLECTIONS)
  } catch {
    return null
  }
}
