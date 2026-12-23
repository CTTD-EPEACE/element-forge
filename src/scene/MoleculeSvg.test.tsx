import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { evaluateMix } from '../engine/evaluate'
import type { ElementMix } from '../engine/mix'
import { buildSceneGraph } from './graph'
import MoleculeSvg from './MoleculeSvg'
import moleculeSource from './MoleculeSvg.tsx?raw'
import { bestProjectionAxes, contrastText, svgToDataUri } from './svgUtils'

const mix = (...entries: [string, number][]): ElementMix => ({
  entries: entries.map(([symbol, count]) => ({ symbol, count })),
})

const graph = (input: ElementMix) => buildSceneGraph(evaluateMix(input))

describe('MoleculeSvg', () => {
  it('renders element symbols and oxidation charges', () => {
    render(<MoleculeSvg graph={graph(mix(['H', 2], ['O', 1]))} title="Water" />)
    expect(screen.getByRole('img', { name: 'Water' })).toBeInTheDocument()
    expect(screen.getAllByText('H')).toHaveLength(2)
    expect(screen.getByText('O')).toBeInTheDocument()
    expect(screen.getAllByText('+1')).toHaveLength(2)
    expect(screen.getByText('-2')).toBeInTheDocument()
  })

  it('shows the bond order for multiple bonds', () => {
    render(<MoleculeSvg graph={graph(mix(['O', 2]))} title="Oxygen" />)
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('offers a downloadable SVG', () => {
    render(<MoleculeSvg graph={graph(mix(['Na', 1], ['Cl', 1]))} title="Salt" />)
    expect(screen.getByRole('button', { name: /download svg/i })).toBeInTheDocument()
  })

  it('handles an empty graph', () => {
    render(<MoleculeSvg graph={{ atoms: [], bonds: [] }} title="Empty" downloadable={false} />)
    expect(screen.getByText(/Nothing to draw/)).toBeInTheDocument()
  })

  it('projects onto the two highest-variance axes', () => {
    const axes = bestProjectionAxes([
      [0, 0, 0],
      [1, 0, 0],
      [0, 0, 2],
    ])
    expect(axes).toEqual([2, 0])
  })

  it('picks a readable text colour and encodes the download URI', () => {
    expect(contrastText('#ffffff')).toBe('#0f172a')
    expect(contrastText('#000000')).toBe('#f8fafc')
    const uri = svgToDataUri('<svg>#</svg>')
    expect(uri.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true)
    expect(uri).not.toContain('<svg>')
    expect(uri).toContain(encodeURIComponent('<svg>#</svg>'))
  })

  it('has no three.js dependency', () => {
    expect(moleculeSource).not.toMatch(/from 'three'|from '@react-three/)
  })
})
