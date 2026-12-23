import { describe, expect, it } from 'vitest'
import { buildLattice, LATTICE_LABELS } from './lattice'

describe('buildLattice', () => {
  it('builds visually distinct FCC, BCC and HCP cells', () => {
    const fcc = buildLattice('fcc')
    const bcc = buildLattice('bcc')
    const hcp = buildLattice('hcp')

    expect(fcc.atoms).toHaveLength(14) // 8 corners + 6 face centres
    expect(bcc.atoms).toHaveLength(9) // 8 corners + 1 body centre
    expect(hcp.atoms.length).toBeGreaterThan(0)

    expect(fcc.atoms).not.toEqual(bcc.atoms)
    expect(bcc.atoms).not.toEqual(hcp.atoms)
    expect(fcc.atoms).not.toEqual(hcp.atoms)
  })

  it('splits rock-salt into two sublattices', () => {
    const cell = buildLattice('rock-salt')
    expect(cell.atoms.filter((atom) => atom.sublattice === 0)).toHaveLength(14)
    expect(cell.atoms.filter((atom) => atom.sublattice === 1)).toHaveLength(13)
  })

  it('places oxygen on the face centres of a perovskite', () => {
    const cell = buildLattice('perovskite')
    expect(cell.atoms.filter((atom) => atom.sublattice === 2)).toHaveLength(6)
    expect(cell.atoms.filter((atom) => atom.sublattice === 1)).toHaveLength(1)
  })

  it('labels every lattice type and gives unknown ones an empty cell', () => {
    expect(Object.keys(LATTICE_LABELS)).toHaveLength(9)
    expect(buildLattice('unknown').atoms).toEqual([])
    expect(buildLattice('amorphous').edges).toEqual([])
  })
})
