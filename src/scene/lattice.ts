/**
 * Unit-cell geometry for the lattice renderer (EF-28).
 *
 * Returns fractional positions inside one cell plus the cell edges for the
 * wireframe. Sublattice indices let the renderer colour the different sites
 * (e.g. the two ions of a rock-salt cell).
 */

import type { LatticeType } from '../engine/types'
import type { Vec3 } from './graph'

export interface LatticeAtom {
  position: Vec3
  /** Which element sublattice this site belongs to (0, 1, 2). */
  sublattice: number
}

export interface LatticeCell {
  atoms: LatticeAtom[]
  /** Cell edges for the wireframe overlay. */
  edges: [Vec3, Vec3][]
}

export const LATTICE_LABELS: Record<LatticeType, string> = {
  fcc: 'Face-centred cubic (FCC)',
  bcc: 'Body-centred cubic (BCC)',
  hcp: 'Hexagonal close-packed (HCP)',
  diamond: 'Diamond cubic',
  'rock-salt': 'Rock-salt (NaCl type)',
  perovskite: 'Perovskite (ABO3)',
  'simple-cubic': 'Simple cubic',
  amorphous: 'Amorphous',
  unknown: 'Unknown',
}

export type LatticeView = 'front' | 'top' | 'iso'

export const LATTICE_VIEW_LABELS: Record<LatticeView, string> = {
  front: 'Front',
  top: 'Top',
  iso: 'Isometric',
}

const CORNERS: Vec3[] = []
const FACE_CENTRES: Vec3[] = []
const EDGE_CENTRES: Vec3[] = []

for (let x = 0; x <= 1; x++) {
  for (let y = 0; y <= 1; y++) {
    for (let z = 0; z <= 1; z++) {
      CORNERS.push([x, y, z])
    }
  }
}
FACE_CENTRES.push([0.5, 0.5, 0], [0.5, 0.5, 1], [0.5, 0, 0.5], [0.5, 1, 0.5], [0, 0.5, 0.5], [1, 0.5, 0.5])
EDGE_CENTRES.push(
  [0.5, 0, 0],
  [0.5, 1, 0],
  [0.5, 0, 1],
  [0.5, 1, 1],
  [0, 0.5, 0],
  [1, 0.5, 0],
  [0, 0.5, 1],
  [1, 0.5, 1],
  [0, 0, 0.5],
  [1, 0, 0.5],
  [0, 1, 0.5],
  [1, 1, 0.5],
)

/** The 12 cube edges: corner pairs differing in exactly one coordinate. */
const CUBE_EDGES: [Vec3, Vec3][] = []
for (const corner of CORNERS) {
  for (let axis = 0; axis < 3; axis++) {
    if (corner[axis] === 0) {
      const other: Vec3 = [...corner]
      other[axis] = 1
      CUBE_EDGES.push([corner, other])
    }
  }
}

function site(position: Vec3, sublattice = 0): LatticeAtom {
  return { position, sublattice }
}

/** Hexagonal cell of the HCP structure, scaled to match the cubic cells. */
function hcpCell(): LatticeCell {
  const c = 1.633
  const scale = 0.5
  const atoms: LatticeAtom[] = []
  const edges: [Vec3, Vec3][] = []

  for (const [z, sub] of [
    [0, 0],
    [c, 0],
  ] as const) {
    const ring: Vec3[] = [[0, 0, z * scale]]
    for (let k = 0; k < 6; k++) {
      const angle = (k * Math.PI) / 3
      ring.push([Math.cos(angle) * scale, Math.sin(angle) * scale, z * scale])
    }
    ring.forEach((position) => atoms.push(site(position, sub)))
    for (let k = 1; k <= 6; k++) {
      edges.push([ring[k], ring[(k % 6) + 1]])
    }
  }
  for (let k = 1; k <= 6; k++) {
    edges.push([atoms[k].position, atoms[k + 7].position])
  }

  for (let k = 0; k < 3; k++) {
    const angle = Math.PI / 6 + (k * 2 * Math.PI) / 3
    atoms.push(
      site(
        [(Math.cos(angle) * scale) / Math.sqrt(3), (Math.sin(angle) * scale) / Math.sqrt(3), (c / 2) * scale],
        0,
      ),
    )
  }

  return { atoms, edges }
}

export function buildLattice(type: LatticeType): LatticeCell {
  switch (type) {
    case 'bcc':
      return { atoms: [...CORNERS.map((p) => site(p)), site([0.5, 0.5, 0.5])], edges: CUBE_EDGES }
    case 'fcc':
      return {
        atoms: [...CORNERS.map((p) => site(p)), ...FACE_CENTRES.map((p) => site(p))],
        edges: CUBE_EDGES,
      }
    case 'diamond':
      return {
        atoms: [
          ...CORNERS.map((p) => site(p)),
          ...FACE_CENTRES.map((p) => site(p)),
          site([0.25, 0.25, 0.25]),
          site([0.25, 0.75, 0.75]),
          site([0.75, 0.25, 0.75]),
          site([0.75, 0.75, 0.25]),
        ],
        edges: CUBE_EDGES,
      }
    case 'rock-salt':
      return {
        atoms: [
          ...CORNERS.map((p) => site(p, 0)),
          ...FACE_CENTRES.map((p) => site(p, 0)),
          ...EDGE_CENTRES.map((p) => site(p, 1)),
          site([0.5, 0.5, 0.5], 1),
        ],
        edges: CUBE_EDGES,
      }
    case 'perovskite':
      return {
        atoms: [
          ...CORNERS.map((p) => site(p, 0)),
          site([0.5, 0.5, 0.5], 1),
          ...FACE_CENTRES.map((p) => site(p, 2)),
        ],
        edges: CUBE_EDGES,
      }
    case 'hcp':
      return hcpCell()
    case 'simple-cubic':
      return { atoms: CORNERS.map((p) => site(p)), edges: CUBE_EDGES }
    case 'amorphous':
    case 'unknown':
      return { atoms: [], edges: [] }
  }
}
