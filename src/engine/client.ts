/**
 * Client for the engine Web Worker.
 *
 * `evaluate` is a promise; `generate` is an async iterator that streams
 * batches as they arrive. The worker is injected as `WorkerLike`, so the
 * client is testable without a real Worker.
 */

import type { EngineEvaluation } from './evaluate'
import type { ElementMix } from './mix'
import type { EngineRequest, EngineResponse } from './protocol'
import type { EngineOptions } from './types'

/** The subset of Worker the client needs. */
export interface WorkerLike {
  postMessage(message: EngineRequest): void
  addEventListener(type: 'message', listener: (event: { data: EngineResponse }) => void): void
  removeEventListener(type: 'message', listener: (event: { data: EngineResponse }) => void): void
  terminate?(): void
}

/** A promise-based queue that turns pushed values into an async iterator. */
class AsyncQueue<T> {
  private items: T[] = []
  private waiters: ((result: IteratorResult<T>) => void)[] = []
  private finished = false
  private failure: Error | null = null

  push(item: T): void {
    const waiter = this.waiters.shift()
    if (waiter) waiter({ value: item, done: false })
    else this.items.push(item)
  }

  end(): void {
    this.finished = true
    for (const waiter of this.waiters.splice(0)) {
      waiter({ value: undefined as never, done: true })
    }
  }

  fail(error: Error): void {
    this.failure = error
    this.end()
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    while (true) {
      if (this.items.length > 0) {
        yield this.items.shift()!
        continue
      }
      if (this.finished) {
        if (this.failure) throw this.failure
        return
      }
      const next = await new Promise<IteratorResult<T>>((resolve) => this.waiters.push(resolve))
      if (next.done) {
        if (this.failure) throw this.failure
        return
      }
      yield next.value
    }
  }
}

export interface GenerateOptions {
  pool: string[]
  seed?: number
  filter?: import('./generator').CombinationFilter
  /** Stop after this many mixes; defaults to 500. */
  limit?: number
}

export class EngineClient {
  private readonly worker: WorkerLike
  private readonly pending = new Map<
    string,
    { resolve: (evaluation: EngineEvaluation) => void; reject: (error: Error) => void }
  >()
  private readonly queues = new Map<string, AsyncQueue<ElementMix>>()
  private counter = 0

  constructor(worker: WorkerLike) {
    this.worker = worker
    this.worker.addEventListener('message', this.handleMessage)
  }

  private nextId(): string {
    this.counter += 1
    return `req-${this.counter}`
  }

  private handleMessage = (event: { data: EngineResponse }): void => {
    const response = event.data

    switch (response.type) {
      case 'result': {
        const pending = this.pending.get(response.id)
        if (pending) {
          this.pending.delete(response.id)
          pending.resolve(response.evaluation)
        }
        break
      }
      case 'mixes': {
        const queue = this.queues.get(response.id)
        if (queue) for (const mix of response.mixes) queue.push(mix)
        break
      }
      case 'progress':
        break
      case 'done': {
        this.queues.get(response.id)?.end()
        this.queues.delete(response.id)
        break
      }
      case 'error': {
        const error = new Error(response.message)
        const pending = this.pending.get(response.id)
        if (pending) {
          this.pending.delete(response.id)
          pending.reject(error)
        }
        const queue = this.queues.get(response.id)
        if (queue) {
          queue.fail(error)
          this.queues.delete(response.id)
        }
        break
      }
    }
  }

  evaluate(mix: ElementMix, options?: EngineOptions): Promise<EngineEvaluation> {
    const id = this.nextId()
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.worker.postMessage({ type: 'evaluate', id, mix, options })
    })
  }

  generate({ pool, seed, filter, limit = 500 }: GenerateOptions): AsyncGenerator<ElementMix> {
    const id = this.nextId()
    const queue = new AsyncQueue<ElementMix>()
    this.queues.set(id, queue)
    this.worker.postMessage({ type: 'generate', id, pool, seed, filter, limit })
    return queue[Symbol.asyncIterator]()
  }

  dispose(): void {
    this.worker.removeEventListener('message', this.handleMessage)
    this.worker.terminate?.()
    for (const pending of this.pending.values()) {
      pending.reject(new Error('Engine client disposed'))
    }
    this.pending.clear()
    for (const queue of this.queues.values()) queue.fail(new Error('Engine client disposed'))
    this.queues.clear()
  }
}

/** Create a client backed by a real module worker (browser only). */
export function createEngineClient(): EngineClient {
  const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as WorkerLike
  return new EngineClient(worker)
}
