import { describe, expect, it } from 'vitest'
import { CONDITION_PRESETS } from './conditions'
import {
  createManifest,
  hashManifest,
  manifestFromJson,
  manifestToJson,
  stableStringify,
} from './manifest'
import type { ElementMix } from './mix'

const mix: ElementMix = {
  entries: [
    { symbol: 'H', count: 2 },
    { symbol: 'O', count: 1 },
  ],
}

describe('createManifest', () => {
  it('records inputs, conditions, seed and versions', () => {
    const manifest = createManifest(mix, CONDITION_PRESETS.stp, { seed: 7 })
    expect(manifest.inputs.entries).toEqual([
      { symbol: 'H', count: 2 },
      { symbol: 'O', count: 1 },
    ])
    expect(manifest.conditions).toEqual(CONDITION_PRESETS.stp)
    expect(manifest.seed).toBe(7)
    expect(manifest.engineVersion.length).toBeGreaterThan(0)
    expect(manifest.datasetVersion).toMatch(/^\d+\.\d+\.\d+$/)
    // Conditions live in their own field, not duplicated inside options.
    expect(manifest.options.conditions).toBeUndefined()
  })
})

describe('hashManifest', () => {
  it('is stable and sensitive to the conditions', () => {
    const a = hashManifest(createManifest(mix, CONDITION_PRESETS.stp))
    const b = hashManifest(createManifest(mix, CONDITION_PRESETS.stp))
    const hot = hashManifest(createManifest(mix, CONDITION_PRESETS['high-temperature']))
    expect(a).toBe(b)
    expect(a).toMatch(/^[0-9a-f]{8}$/)
    expect(hot).not.toBe(a)
  })

  it('ignores key order in the JSON', () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe(
      stableStringify({ a: { c: 3, d: 2 }, b: 1 }),
    )
  })
})

describe('manifest serialisation', () => {
  it('round-trips to the same manifest and run id', () => {
    const manifest = createManifest(mix, CONDITION_PRESETS.aqueous, {
      seed: 3,
      forcedOxidationStates: { O: -1 },
    })
    const restored = manifestFromJson(manifestToJson(manifest))
    expect(restored).toEqual(manifest)
    expect(hashManifest(restored!)).toBe(hashManifest(manifest))
  })

  it('rejects malformed input', () => {
    expect(manifestFromJson('not json')).toBeNull()
    expect(manifestFromJson('{"inputs":{}}')).toBeNull()
  })
})
