import { describe, expect, it } from 'vitest'
import {
  addItem,
  COLLECTIONS_STORAGE_KEY,
  createCollection,
  exportCollections,
  importCollections,
  loadCollections,
  MAX_ITEMS_PER_COLLECTION,
  removeItem,
  saveCollections,
} from './collections'
import { evaluateMix } from './evaluate'
import type { StorageLike } from './history'

const water = evaluateMix({
  entries: [
    { symbol: 'H', count: 2 },
    { symbol: 'O', count: 1 },
  ],
})
const salt = evaluateMix({
  entries: [
    { symbol: 'Na', count: 1 },
    { symbol: 'Cl', count: 1 },
  ],
})

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
    removeItem: (key) => {
      data.delete(key)
    },
  }
}

describe('collections', () => {
  it('creates a collection and adds runs (deduped by run id)', () => {
    let collection = createCollection('Research', { id: 'col-1', now: 'T0' })
    expect(collection).toMatchObject({ id: 'col-1', name: 'Research', items: [] })

    collection = addItem(collection, water.manifest, 'H2O', { now: 'T1' })
    collection = addItem(collection, water.manifest, 'H2O', { now: 'T2' })
    expect(collection.items).toHaveLength(1)
    expect(collection.items[0].runId).toBe(water.runId)

    collection = addItem(collection, salt.manifest, 'NaCl', { now: 'T3' })
    expect(collection.items.map((item) => item.label)).toEqual(['NaCl', 'H2O'])

    collection = removeItem(collection, salt.runId)
    expect(collection.items.map((item) => item.label)).toEqual(['H2O'])
  })

  it('bounds the items per collection', () => {
    let collection = createCollection('Big')
    for (let index = 0; index < MAX_ITEMS_PER_COLLECTION + 5; index++) {
      collection = addItem(collection, { ...water.manifest, seed: index }, `run-${index}`)
    }
    expect(collection.items).toHaveLength(MAX_ITEMS_PER_COLLECTION)
  })

  it('persists locally and survives a reload', () => {
    const storage = memoryStorage()
    const collection = addItem(
      createCollection('Saved', { id: 'col-2' }),
      water.manifest,
      'H2O',
    )
    saveCollections([collection], storage)

    const reloaded = loadCollections(storage)
    expect(reloaded).toHaveLength(1)
    expect(reloaded[0].items[0].manifest).toEqual(water.manifest)
  })

  it('returns [] for missing or malformed storage', () => {
    expect(loadCollections(null)).toEqual([])
    const storage = memoryStorage()
    storage.setItem(COLLECTIONS_STORAGE_KEY, 'not json')
    expect(loadCollections(storage)).toEqual([])
    storage.setItem(
      COLLECTIONS_STORAGE_KEY,
      JSON.stringify({ version: 99, collections: [] }),
    )
    expect(loadCollections(storage)).toEqual([])
  })

  it('round-trips export / import', () => {
    const collection = addItem(
      createCollection('Shared', { id: 'col-3', now: 'T0' }),
      salt.manifest,
      'NaCl',
      { now: 'T1' },
    )
    expect(importCollections(exportCollections([collection]))).toEqual([collection])
  })

  it('validates on import and drops invalid items', () => {
    expect(importCollections('nope')).toBeNull()
    expect(importCollections(JSON.stringify({ version: 2, collections: [] }))).toBeNull()

    const mixed = importCollections(
      JSON.stringify({
        version: 1,
        collections: [
          {
            id: 'c',
            name: 'x',
            items: [{ manifest: { nope: true } }, { manifest: salt.manifest, label: 'ok' }],
          },
        ],
      }),
    )
    expect(mixed?.[0].items).toHaveLength(1)
    expect(mixed?.[0].items[0].label).toBe('ok')
  })
})
