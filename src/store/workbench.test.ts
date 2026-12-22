import { beforeEach, describe, expect, it } from 'vitest'
import { useWorkbench } from './workbench'

const state = () => useWorkbench.getState()

describe('workbench store', () => {
  beforeEach(() => state().clear())

  it('adds elements and merges duplicates', () => {
    state().add('H')
    state().add('O')
    state().add('H')
    expect(state().entries).toEqual([
      { symbol: 'H', count: 2 },
      { symbol: 'O', count: 1 },
    ])
  })

  it('has no cap on counts or distinct elements', () => {
    for (let index = 0; index < 50; index += 1) state().add('Fe')
    expect(state().entries[0].count).toBe(50)

    state().add('C')
    state().add('U')
    expect(state().entries).toHaveLength(3)
  })

  it('increments and decrements without going below zero', () => {
    state().add('Cl')
    state().increment('Cl')
    expect(state().entries[0].count).toBe(2)

    state().decrement('Cl')
    state().decrement('Cl')
    expect(state().entries).toEqual([])
  })

  it('removes an element entirely', () => {
    state().add('Na')
    state().add('Cl')
    state().remove('Na')
    expect(state().entries).toEqual([{ symbol: 'Cl', count: 1 }])
  })

  it('clears the workbench', () => {
    state().add('Au')
    state().clear()
    expect(state().entries).toEqual([])
  })
})
