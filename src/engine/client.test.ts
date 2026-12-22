import { describe, expect, it } from 'vitest'
import { EngineClient, type WorkerLike } from './client'
import type { ElementMix } from './mix'
import type { EngineRequest, EngineResponse } from './protocol'
import { handleRequest } from './workerCore'

/** A Worker that handles requests synchronously on the same thread. */
class FakeWorker implements WorkerLike {
  readonly posted: EngineRequest[] = []
  private readonly listeners = new Set<(event: { data: EngineResponse }) => void>()

  postMessage(message: EngineRequest): void {
    this.posted.push(message)
    handleRequest(message, (response) => this.deliver(response))
  }

  deliver(response: EngineResponse): void {
    for (const listener of this.listeners) listener({ data: response })
  }

  addEventListener(_type: 'message', listener: (event: { data: EngineResponse }) => void): void {
    this.listeners.add(listener)
  }

  removeEventListener(_type: 'message', listener: (event: { data: EngineResponse }) => void): void {
    this.listeners.delete(listener)
  }
}

const water: ElementMix = { entries: [{ symbol: 'H', count: 2 }, { symbol: 'O', count: 1 }] }

describe('EngineClient', () => {
  it('resolves evaluate with the worker result', async () => {
    const client = new EngineClient(new FakeWorker())
    const evaluation = await client.evaluate(water)
    expect(evaluation.formula).toBe('H2O')
    expect(evaluation.oxidation.assignments).toHaveLength(2)
  })

  it('streams generated mixes until done', async () => {
    const client = new EngineClient(new FakeWorker())
    const mixes: ElementMix[] = []
    for await (const mix of client.generate({ pool: ['H', 'O'], limit: 7 })) {
      mixes.push(mix)
    }
    expect(mixes).toHaveLength(7)
  })

  it('surfaces worker errors on the stream', async () => {
    const client = new EngineClient(new FakeWorker())
    const iterator = client.generate({
      pool: ['H'],
      limit: 5,
      filter: {
        accept: () => {
          throw new Error('boom')
        },
      },
    })
    await expect(iterator.next()).rejects.toThrow('boom')
  })

  it('correlates concurrent requests by id', async () => {
    const client = new EngineClient(new FakeWorker())
    const [waterResult, saltResult] = await Promise.all([
      client.evaluate(water),
      client.evaluate({ entries: [{ symbol: 'Na', count: 1 }, { symbol: 'Cl', count: 1 }] }),
    ])
    expect(waterResult.formula).toBe('H2O')
    expect(saltResult.formula).toBe('NaCl')
  })

  it('rejects pending work on dispose', async () => {
    const worker = new FakeWorker()
    const client = new EngineClient(worker)
    // Stop delivering responses so the request stays pending.
    worker.deliver = () => {}
    const pending = client.evaluate(water)
    client.dispose()
    await expect(pending).rejects.toThrow(/disposed/i)
  })
})
