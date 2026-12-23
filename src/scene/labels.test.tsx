import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import { buildSceneGraph } from './graph'
import { buildMetricLabels, filterLabels, LABEL_GROUPS } from './labels'
import MetricLabelList from './MetricLabelList'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const graph = (input: ElementMix) => buildSceneGraph(evaluateMix(input))

describe('buildMetricLabels', () => {
  it('makes one oxidation and one charge label per element', () => {
    const labels = buildMetricLabels(graph(mix(['H', 2], ['O', 1])))
    expect(labels.filter((label) => label.group === 'oxidation').map((label) => label.symbol)).toEqual(
      ['H', 'O'],
    )
    expect(labels.filter((label) => label.group === 'charge')).toHaveLength(2)
    for (const label of labels) {
      expect(label.confidence).toBeDefined()
      expect(label.source.length).toBeGreaterThan(0)
      expect(label.text.length).toBeGreaterThan(0)
    }
  })

  it('formats oxidation labels with signs', () => {
    const labels = buildMetricLabels(graph(mix(['Na', 1], ['Cl', 1])))
    expect(labels.find((label) => label.group === 'oxidation' && label.symbol === 'Na')?.text).toBe(
      '+1',
    )
    expect(labels.find((label) => label.group === 'oxidation' && label.symbol === 'Cl')?.text).toBe(
      '-1',
    )
  })
})

describe('filterLabels', () => {
  const labels = buildMetricLabels(graph(mix(['H', 2], ['O', 1])))

  it('honours group toggles', () => {
    expect(filterLabels(labels, { groups: ['oxidation'] }).every((label) => label.group === 'oxidation')).toBe(
      true,
    )
  })

  it('declutters at low zoom', () => {
    expect(filterLabels(labels, { zoomLevel: 0.9 })).toHaveLength(4)
    expect(filterLabels(labels, { zoomLevel: 0.6 }).every((label) => label.group === 'oxidation')).toBe(
      true,
    )
    expect(filterLabels(labels, { zoomLevel: 0.3 })).toEqual([])
  })

  it('caps labels per group', () => {
    const crowded = buildMetricLabels(
      graph(mix(['Fe', 2], ['O', 3], ['C', 1], ['H', 2], ['N', 1], ['S', 1])),
    )
    for (const group of LABEL_GROUPS) {
      expect(
        filterLabels(crowded, { maxPerGroup: 2 }).filter((label) => label.group === group).length,
      ).toBeLessThanOrEqual(2)
    }
  })
})

describe('MetricLabelList', () => {
  it('mirrors the labels with their confidence and source', () => {
    const labels = buildMetricLabels(graph(mix(['H', 2], ['O', 1])))
    render(<MetricLabelList labels={labels} />)
    const list = screen.getByRole('list', { name: 'Metric labels' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(labels.length)
    expect(within(list).getAllByText(/speculative/).length).toBeGreaterThan(0)
    expect(within(list).getAllByText(/oxidation-state assignment/).length).toBeGreaterThan(0)
  })

  it('renders nothing when there are no labels', () => {
    const { container } = render(<MetricLabelList labels={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
