/**
 * Bonding in each state of matter (solid, liquid, gas, plasma).
 *
 * The material class sets the bonding family (metallic / ionic / network /
 * molecular); the state decides how much of that bonding survives, what form
 * it takes and which charge carriers can move:
 *
 * - solid:   fixed lattice, bonds intact
 * - liquid:  bonds mostly intact but mobile (molten ions, metallic liquid)
 * - gas:     most bonds broken, discrete molecules, atoms or ion pairs
 * - plasma:  ionised - no chemical bonds, free electrons and ions
 *
 * Researchers can move between states by fine-tuning the experiment
 * conditions (temperature / pressure), which drive the phase in EF-20.
 */

import type { BondResult } from './bonding'
import type { MaterialResult } from './material'
import type {
  BondingForm,
  MaterialClass,
  MatterState,
  StateBonding,
  StateBondingOverview,
} from './types'
import { MATTER_STATES } from './types'

type Family = 'metallic' | 'ionic' | 'network' | 'molecular'

export const BONDING_FORM_LABELS: Record<BondingForm, string> = {
  lattice: 'Lattice',
  metallic: 'Metallic',
  'ionic-mobile': 'Mobile ions',
  molecular: 'Molecular',
  atomic: 'Atomic',
  ionized: 'Ionised',
  unknown: 'Unknown',
}

function familyOf(materialClass: MaterialClass): Family {
  switch (materialClass) {
    case 'metal':
    case 'alloy':
    case 'intermetallic':
      return 'metallic'
    case 'salt':
    case 'base':
      return 'ionic'
    case 'ceramic':
    case 'glass-former':
    case 'semiconductor':
      return 'network'
    default:
      return 'molecular'
  }
}

const RETENTION: Record<MatterState, Record<Family, number>> = {
  solid: { metallic: 1, ionic: 1, network: 1, molecular: 1 },
  liquid: { metallic: 0.8, ionic: 0.4, network: 0.7, molecular: 0.6 },
  gas: { metallic: 0.05, ionic: 0.1, network: 0.15, molecular: 0.3 },
  plasma: { metallic: 0, ionic: 0, network: 0, molecular: 0 },
}

function formFor(state: MatterState, family: Family, materialClass: MaterialClass): BondingForm {
  if (state === 'plasma') return 'ionized'
  if (state === 'solid') {
    return family === 'metallic' ? 'metallic' : family === 'molecular' ? 'molecular' : 'lattice'
  }
  if (state === 'liquid') {
    if (family === 'metallic') return 'metallic'
    if (family === 'ionic') return 'ionic-mobile'
    if (family === 'network') return 'lattice'
    return 'molecular'
  }
  // gas
  if (materialClass === 'inert-gas' || family === 'metallic') return 'atomic'
  return 'molecular'
}

function carriersFor(
  state: MatterState,
  family: Family,
  materialClass: MaterialClass,
): StateBonding['carriers'] {
  if (state === 'plasma') return 'both'
  if (state === 'gas') {
    return materialClass === 'inert-gas' || family === 'metallic' ? 'none' : 'molecules'
  }
  if (state === 'solid') {
    return family === 'metallic' || materialClass === 'semiconductor' ? 'electrons' : 'none'
  }
  // liquid
  if (family === 'metallic') return 'electrons'
  if (family === 'ionic') return 'ions'
  if (family === 'molecular') return 'molecules'
  return 'none'
}

function labelFor(state: MatterState, family: Family, materialClass: MaterialClass): string {
  if (state === 'plasma') return 'Ionised gas (nuclei + electrons)'
  if (state === 'solid') {
    if (family === 'metallic') return 'Metallic lattice'
    if (family === 'ionic') return 'Ionic lattice'
    if (family === 'network') {
      return materialClass === 'semiconductor' ? 'Covalent crystal' : 'Covalent / glass network'
    }
    return materialClass === 'inert-gas' ? 'Van der Waals solid' : 'Molecular crystal'
  }
  if (state === 'liquid') {
    if (family === 'metallic') return 'Metallic liquid'
    if (family === 'ionic') return 'Molten salt (mobile ions)'
    if (family === 'network') return 'Viscous network liquid'
    return 'Molecular liquid'
  }
  // gas
  if (materialClass === 'inert-gas') return 'Monatomic gas'
  if (family === 'molecular') return 'Discrete molecules'
  if (family === 'ionic') return 'Ion pairs / vapour'
  return 'Metal vapour'
}

const CARRIER_TEXT: Record<StateBonding['carriers'], string> = {
  none: 'no mobile charge carriers',
  ions: 'mobile ions',
  electrons: 'mobile electrons',
  both: 'free electrons and ions',
  molecules: 'whole molecules move',
}

function explanationFor(
  state: MatterState,
  family: Family,
  retention: number,
  carriers: StateBonding['carriers'],
  primaryBond: string,
): string {
  const carriersText = CARRIER_TEXT[carriers]
  switch (state) {
    case 'solid':
      return `At solid temperatures the ${family} bonds (${primaryBond}) hold the atoms in fixed positions; ${carriersText}.`
    case 'liquid':
      return `Melting keeps roughly ${Math.round(retention * 100)}% of the bonding but lets the atoms slide; ${carriersText}.`
    case 'gas':
      return `Vaporisation breaks most bonds - only about ${Math.round(retention * 100)}% survive; ${carriersText}.`
    case 'plasma':
      return 'Above about 10,000 K collisions strip electrons, so chemical bonds no longer exist; free electrons and ions move independently.'
  }
}

export function stateBondingFor(
  state: MatterState,
  material: MaterialResult,
  bonding: BondResult,
): StateBonding {
  const materialClass = material.materialClass.value
  const family = familyOf(materialClass)
  const bondRetention = RETENTION[state][family]
  const carriers = carriersFor(state, family, materialClass)

  return {
    state,
    form: formFor(state, family, materialClass),
    label: labelFor(state, family, materialClass),
    bondRetention,
    carriers,
    explanation: explanationFor(state, family, bondRetention, carriers, bonding.primary),
    confidence: materialClass === 'unknown' ? 'speculative' : 'derived',
  }
}

export function stateBondingOverview({
  material,
  bonding,
}: {
  material: MaterialResult
  bonding: BondResult
}): StateBondingOverview {
  const phase = material.phase.value
  return {
    current: phase === 'unknown' ? 'solid' : phase,
    states: MATTER_STATES.map((state) => stateBondingFor(state, material, bonding)),
  }
}
