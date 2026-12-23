/**
 * Engine benchmarks (EF-51).
 *
 * Measures combination throughput, evaluation throughput per batch size and
 * retained heap, and asserts soft regression thresholds. The measured numbers
 * are printed so CI logs show a regression before it breaks the build.
 *
 * Reference hardware and the justification of the defaults are in
 * docs/BENCHMARKS.md.
 */

import { describe, expect, it } from 'vitest'
import { evaluateMix } from './evaluate'
import { generateCombinations } from './generator'
import type { ElementMix } from './mix'

const POOL = [
  'H', 'He', 'Li', 'C', 'N', 'O', 'F', 'Na', 'Mg', 'Al',
  'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca', 'Fe', 'Cu', 'Zn',
]

function take(count: number): ElementMix[] {
  const generator = generateCombinations({
    pool: POOL,
    seed: 1,
    filter: { maxDistinctElements: 3, maxAtoms: 6 },
  })
  const mixes: ElementMix[] = []
  for (const mix of generator) {
    mixes.push(mix)
    if (mixes.length >= count) break
  }
  return mixes
}

function time(fn: () => void): number {
  const start = performance.now()
  fn()
  return performance.now() - start
}

describe('engine benchmarks', () => {
  it('generates combinations quickly (soft threshold)', () => {
    const count = 20_000
    const elapsed = time(() => take(count))
    const perSecond = (count / elapsed) * 1000
    console.log(`[bench] generator: ${perSecond.toFixed(0)} combinations/s (${count} in ${elapsed.toFixed(0)} ms)`)
    expect(perSecond).toBeGreaterThan(2_000)
  })

  it('evaluates mixes in batches of 25 / 50 / 100 / 200', () => {
    const mixes = take(400)
    const timings: Record<number, number> = {}

    for (const batchSize of [25, 50, 100, 200]) {
      let elapsed = 0
      for (let start = 0; start < mixes.length; start += batchSize) {
        const batch = mixes.slice(start, start + batchSize)
        elapsed += time(() => {
          for (const mix of batch) evaluateMix(mix, { seed: 1 })
        })
      }
      timings[batchSize] = elapsed
      console.log(`[bench] evaluate 400 mixes in batches of ${batchSize}: ${elapsed.toFixed(0)} ms`)
    }

    // Every batch size must stay under a generous ceiling...
    for (const elapsed of Object.values(timings)) expect(elapsed).toBeLessThan(20_000)
    // ...and no batch size may be wildly worse than the best one. This is a
    // soft bound: a shared CI runner is noisy, so it only catches gross
    // regressions.
    const best = Math.min(...Object.values(timings))
    const worst = Math.max(...Object.values(timings))
    expect(worst / best).toBeLessThan(5)
  })

  it('keeps memory bounded while working through a large stream', () => {
    // `process` is a Node global and is not part of the app's type surface.
    const memoryUsage = (
      globalThis as {
        process?: { memoryUsage?: () => { heapUsed: number } }
      }
    ).process?.memoryUsage
    if (!memoryUsage) return

    const before = memoryUsage().heapUsed
    let atoms = 0
    for (const mix of take(5_000)) {
      const evaluation = evaluateMix(mix, { seed: 1 })
      atoms += evaluation.bonding.bonds.length
    }
    const growthMb = (memoryUsage().heapUsed - before) / 1024 / 1024
    console.log(`[bench] heap growth after 5000 evaluations: ${growthMb.toFixed(1)} MB (${atoms} bonds)`)

    // The generator streams, so only the last evaluation should be retained.
    expect(growthMb).toBeLessThan(200)
  })
})
