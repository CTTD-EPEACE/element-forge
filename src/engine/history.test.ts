import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import {
  addHistoryEntry,
  clearHistory,
  createHistoryEntry,
  exportHistory,
  HISTORY_LIMIT,
  HISTORY_STORAGE_KEY,
  importHistory,
  loadHistory,
  saveHistory,
  type StorageLike,
} from './history'
import type { ElementMix } from './mix'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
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

const water = evaluateMix(mix(['H', 2], ['O', 1]))
const salt = evaluateMix(mix(['Na', 1], ['Cl', 1]))
const iron = evaluateMix(mix(['Fe', 1]))

describe('createHistoryEntry', () => {
  it('summarises the run and restores exactly', () => {
    const entry = createHistoryEntry(water, { timestamp: '2026-01-01T00:00:00.000Z' })
    expect(entry.runId).toBe(water.runId)
    expect(entry.summary).toContain('H2O')
    expect(entry.thumbnail).toMatch(/^data:image\/svg\+xml/)
    expect(entry.manifest).toEqual(water.manifest)
  })
})

describe('addHistoryEntry', () => {
  it('prepends, dedupes by run id and evicts beyond the limit', () => {
    let entries = addHistoryEntry([], createHistoryEntry(water, { timestamp: '1' }))
    entries = addHistoryEntry(entries, createHistoryEntry(salt, { timestamp: '2' }))
    expect(entries.map((entry) => entry.runId)).toEqual([salt.runId, water.runId])

    // Re-recording water moves it to the front instead of duplicating it.
    entries = addHistoryEntry(entries, createHistoryEntry(water, { timestamp: '3' }))
    expect(entries).toHaveLength(2)
    expect(entries[0].runId).toBe(water.runId)

    // Bounded eviction: only the newest HISTORY_LIMIT entries survive.
    let many = entries
    for (let index = 0; index < HISTORY_LIMIT + 5; index++) {
      many = addHistoryEntry(many, {
        ...createHistoryEntry(iron),
        id: `run-${index}`,
        runId: `run-${index}`,
        timestamp: String(index),
      })
    }
    expect(many).toHaveLength(HISTORY_LIMIT)
    expect(many[0].runId).toBe(`run-${HISTORY_LIMIT + 4}`)
  })
})

describe('persistence', () => {
  it('survives a reload (same storage, fresh load)', () => {
    const storage = memoryStorage()
    const saved = saveHistory([createHistoryEntry(water, { timestamp: '1' })], storage)
    expect(saved).toHaveLength(1)

    // A "reload" is just another load from the same storage.
    const reloaded = loadHistory(storage)
    expect(reloaded.map((entry) => entry.runId)).toEqual([water.runId])
    expect(reloaded[0].manifest).toEqual(water.manifest)
  })

  it('clears the log', () => {
    const storage = memoryStorage()
    saveHistory([createHistoryEntry(water)], storage)
    clearHistory(storage)
    expect(storage.data.has(HISTORY_STORAGE_KEY)).toBe(false)
    expect(loadHistory(storage)).toEqual([])
  })

  it('returns an empty log for missing or malformed storage', () => {
    expect(loadHistory(null)).toEqual([])
    const storage = memoryStorage()
    storage.setItem(HISTORY_STORAGE_KEY, 'not json')
    expect(loadHistory(storage)).toEqual([])
    storage.setItem(HISTORY_STORAGE_KEY, '{"a":1}')
    expect(loadHistory(storage)).toEqual([])
  })

  it('drops the oldest half when the quota is exceeded', () => {
    const storage = memoryStorage()
    let calls = 0
    const failing: StorageLike = {
      getItem: storage.getItem,
      removeItem: storage.removeItem,
      setItem: (key, value) => {
        calls++
        if (calls === 1) throw new Error('QuotaExceededError')
        storage.setItem(key, value)
      },
    }
    const entries = [iron, salt, water].map((evaluation) => createHistoryEntry(evaluation))
    const saved = saveHistory(entries, failing)
    expect(saved).toHaveLength(1)
    expect(loadHistory(storage)).toHaveLength(1)
  })
})

describe('import / export', () => {
  it('round-trips the whole log', () => {
    const entries = [createHistoryEntry(water), createHistoryEntry(salt)]
    const restored = importHistory(exportHistory(entries))
    expect(restored).toEqual(entries)
  })

  it('rejects malformed input', () => {
    expect(importHistory('nope')).toBeNull()
    expect(importHistory('{"entries":[]}')).toEqual([])
    expect(importHistory('{"version":1}')).toBeNull()
  })
})
