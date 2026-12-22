import { describe, expect, it } from 'vitest'
import type { EngineRequest, EngineResponse } from './protocol'
import { GENERATION_BATCH_SIZE, handleRequest } from './workerCore'

const run = (request: EngineRequest): EngineResponse[] => {
  const responses: EngineResponse[] = []
  handleRequest(request, (response) => responses.push(response))
  return responses
}

describe('handleRequest', () => {
  it('evaluates a mix and returns one result', () => {
    const responses = run({
      type: 'evaluate',
      id: 'a',
      mix: { entries: [{ symbol: 'H', count: 2 }, { symbol: 'O', count: 1 }] },
    })
    expect(responses).toHaveLength(1)
    expect(responses[0].type).toBe('result')
    if (responses[0].type === 'result') {
      expect(responses[0].id).toBe('a')
      expect(responses[0].evaluation.formula).toBe('H2O')
      expect(responses[0].evaluation.plausibility.plausibility.value).not.toBeNull()
    }
  })

  it('passes options through to the evaluator', () => {
    const responses = run({
      type: 'evaluate',
      id: 'b',
      mix: { entries: [{ symbol: 'Fe', count: 1 }, { symbol: 'O', count: 3 }] },
      options: { forcedOxidationStates: { Fe: 6 } },
    })
    const result = responses[0]
    expect(result.type).toBe('result')
    if (result.type === 'result') {
      expect(result.evaluation.oxidation.assignments.find((a) => a.symbol === 'Fe')?.state).toBe(6)
    }
  })

  it('streams generated mixes in batches and finishes with done', () => {
    const limit = GENERATION_BATCH_SIZE + 20
    const responses = run({ type: 'generate', id: 'g', pool: ['H', 'O'], limit })

    const mixes = responses.flatMap((r) => (r.type === 'mixes' ? r.mixes : []))
    expect(mixes).toHaveLength(limit)
    expect(responses.filter((r) => r.type === 'mixes')).toHaveLength(2)
    expect(responses.at(-1)?.type).toBe('done')
    expect(responses.filter((r) => r.type === 'progress').at(-1)).toMatchObject({
      type: 'progress',
      count: limit,
    })
  })

  it('applies the filter while streaming', () => {
    const responses = run({
      type: 'generate',
      id: 'h',
      pool: ['H', 'O', 'Na'],
      limit: 10,
      filter: { requires: ['Na'] },
    })
    const mixes = responses.flatMap((r) => (r.type === 'mixes' ? r.mixes : []))
    expect(mixes).toHaveLength(10)
    for (const mix of mixes) {
      expect(mix.entries.map((e) => e.symbol)).toContain('Na')
    }
  })

  it('turns a thrown error into an error response', () => {
    const responses = run({
      type: 'generate',
      id: 'i',
      pool: ['H'],
      limit: 5,
      filter: {
        accept: () => {
          throw new Error('boom')
        },
      },
    })
    expect(responses).toEqual([{ type: 'error', id: 'i', message: 'boom' }])
  })
})
