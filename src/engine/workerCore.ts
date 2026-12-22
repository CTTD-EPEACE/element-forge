/**
 * Worker-side request handling, kept free of worker globals so it can be
 * unit-tested in Node.
 */

import { evaluateMix } from './evaluate'
import { generateCombinations } from './generator'
import type { ElementMix } from './mix'
import type { EngineRequest, EngineResponse } from './protocol'

/** How many generated mixes are sent per message. */
export const GENERATION_BATCH_SIZE = 100

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Execute one request, emitting every response it produces. The generator
 * streams batches instead of materialising the whole (unbounded) sequence.
 */
export function handleRequest(
  request: EngineRequest,
  emit: (response: EngineResponse) => void,
): void {
  if (request.type === 'evaluate') {
    try {
      emit({
        type: 'result',
        id: request.id,
        evaluation: evaluateMix(request.mix, request.options),
      })
    } catch (error) {
      emit({ type: 'error', id: request.id, message: errorMessage(error) })
    }
    return
  }

  try {
    let sent = 0
    let generated = 0
    let batch: ElementMix[] = []

    const flush = () => {
      if (batch.length === 0) return
      emit({ type: 'mixes', id: request.id, mixes: batch })
      sent += batch.length
      batch = []
      emit({ type: 'progress', id: request.id, count: sent })
    }

    const mixes = generateCombinations({
      pool: request.pool,
      seed: request.seed,
      filter: request.filter,
    })

    while (generated < request.limit) {
      const next = mixes.next()
      if (next.done) break
      batch.push(next.value)
      generated++
      if (batch.length >= GENERATION_BATCH_SIZE) flush()
    }
    flush()

    emit({ type: 'done', id: request.id })
  } catch (error) {
    emit({ type: 'error', id: request.id, message: errorMessage(error) })
  }
}
