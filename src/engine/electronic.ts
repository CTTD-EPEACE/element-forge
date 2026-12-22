/**
 * Electronic, magnetic and optical estimates (EF-21).
 *
 * These are the "invisible" properties. Everything is a heuristic built from
 * the material class (EF-20), the element dataset and simple electron counting:
 *
 * - Conductivity follows the material class: metals conduct, metalloids sit in
 *   the band-gap range, ionic / network / molecular solids are insulators.
 * - The band gap is estimated from the conduction class and ionic character;
 *   for closed-shell noble-gas atoms the first ionisation energy is a better
 *   anchor. The absorption edge follows from E = hc / lambda.
 * - Magnetism counts valence electrons (odd = unpaired) with overrides for
 *   known ferromagnets, antiferromagnets and closed-shell d10 metals.
 * - Colour mixes the CPK element colours and tints a class-specific base
 *   colour, then names the result. The hex is a hint for the 3D scene.
 *
 * Every output carries confidence and source; nothing here is a measurement.
 */

import type { Confidence, Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'
import type { BondResult } from './bonding'
import type { MaterialResult } from './material'
import { categorical, metric, unknownMetric } from './metric'
import { normalizeMix, type ElementMix } from './mix'
import type {
  CategoricalMetric,
  ColorEstimate,
  ConductivityClass,
  ElectronicProperties,
  EngineWarning,
  HintLevel,
  MagneticOrder,
  MaterialClass,
  Metric,
  Transparency,
} from './types'

export interface ElectronicInput {
  mix: ElementMix
  bonding: BondResult
  material: MaterialResult
}

export interface ElectronicResult extends ElectronicProperties {
  warnings: EngineWarning[]
}

interface Fact {
  symbol: string
  count: number
  element: Element
}

type RGB = [number, number, number]

const CONDUCTING_CLASSES = new Set<MaterialClass>(['metal', 'alloy', 'intermetallic'])
const INSULATING_CLASSES = new Set<MaterialClass>([
  'salt',
  'acid',
  'base',
  'ceramic',
  'polymer',
  'glass-former',
  'insulator',
])

const FERROMAGNETIC_ELEMENTS = new Set(['Fe', 'Co', 'Ni', 'Gd'])
const ANTIFERROMAGNETIC_ELEMENTS = new Set(['Cr', 'Mn'])
const CLOSED_SHELL_METALS = new Set(['Cu', 'Ag', 'Au', 'Zn', 'Cd', 'Hg'])

function maxIonicCharacter(bonding: BondResult): number {
  const values = bonding.bonds
    .map((bond) => bond.ionicCharacter.value)
    .filter((value): value is number => value !== null)
  return values.length > 0 ? Math.max(...values) : 0
}

/* -------------------------------------------------------------------------- */
/* Conductivity and band gap                                                  */
/* -------------------------------------------------------------------------- */

function estimateConductivity(
  entries: Fact[],
  material: MaterialResult,
): CategoricalMetric<ConductivityClass> {
  const materialClass = material.materialClass.value

  if (entries.length === 1) {
    const element = entries[0].element
    if (element.category === 'noble-gas') {
      return categorical('insulator', 'derived', 'noble-gas-closed-shell', 'closed electron shells')
    }
    if (element.category === 'metalloid') {
      return categorical(
        'semiconductor',
        'derived',
        'metalloid-element',
        'metalloids sit between metals and insulators',
      )
    }
    if (element.symbol === 'C') {
      return categorical(
        'conductor',
        'interpolated',
        'carbon-graphite',
        'graphite conducts; diamond is an insulator',
      )
    }
  }

  if (CONDUCTING_CLASSES.has(materialClass)) {
    return categorical(
      'conductor',
      entries.length === 1 ? 'derived' : 'speculative',
      `material-class-${materialClass}`,
      'a metallic material has delocalised electrons',
    )
  }
  if (materialClass === 'semiconductor') {
    return categorical(
      'semiconductor',
      'speculative',
      'material-class-semiconductor',
      'a metalloid-containing material with a small band gap',
    )
  }
  if (INSULATING_CLASSES.has(materialClass)) {
    return categorical(
      'insulator',
      'speculative',
      `material-class-${materialClass}`,
      'no free charge carriers in this class',
    )
  }
  if (materialClass === 'inert-gas') {
    return categorical('insulator', 'derived', 'noble-gas-closed-shell', 'closed electron shells')
  }
  return categorical('unknown', 'unknown', 'no-conductivity-rule', 'the material class is unknown')
}

function estimateBandGap(
  conductivity: CategoricalMetric<ConductivityClass>,
  entries: Fact[],
  bonding: BondResult,
  material: MaterialResult,
): Metric {
  const ionic = maxIonicCharacter(bonding) / 100
  const confidence: Confidence = entries.length === 1 ? 'interpolated' : 'speculative'

  if (material.materialClass.value === 'inert-gas' && entries.length === 1) {
    const first = entries[0].element.ionizationEnergiesEv?.[0]
    if (first !== undefined) {
      return metric(
        Number(first.toFixed(2)),
        'eV',
        'interpolated',
        'first ionisation energy approximates the gap of a closed-shell atom',
      )
    }
  }

  if (conductivity.value === 'conductor') {
    return metric(0, 'eV', confidence, 'metals have no band gap (estimate)')
  }
  if (conductivity.value === 'unknown') {
    return unknownMetric('eV', 'band-gap heuristic', 'the conduction class is unknown')
  }

  const gap =
    conductivity.value === 'semiconductor' ? 1.0 + 1.5 * ionic : 4.5 + 5 * ionic
  return metric(
    Number(gap.toFixed(2)),
    'eV',
    confidence,
    conductivity.value === 'semiconductor'
      ? 'semiconductor gap from ionic character'
      : 'insulator gap from ionic character',
  )
}

/* -------------------------------------------------------------------------- */
/* Magnetism                                                                  */
/* -------------------------------------------------------------------------- */

function estimateMagnetism(
  entries: Fact[],
  material: MaterialResult,
): CategoricalMetric<MagneticOrder> {
  const materialClass = material.materialClass.value
  const symbols = entries.map((entry) => entry.symbol)

  if (entries.length === 0) {
    return categorical('unknown', 'unknown', 'no-elements', 'there is nothing to magnetically classify')
  }

  if (
    entries.length > 0 &&
    entries.every(({ element }) => element.category === 'noble-gas')
  ) {
    return categorical('diamagnetic', 'derived', 'noble-gas-closed-shell', 'all shells are full')
  }

  const metallic = CONDUCTING_CLASSES.has(materialClass)
  const ferromagnetic = symbols.find((symbol) => FERROMAGNETIC_ELEMENTS.has(symbol))
  if (metallic && ferromagnetic) {
    return categorical(
      'ferromagnetic',
      'interpolated',
      'ferromagnetic-metal',
      `${ferromagnetic} aligns spins in the bulk`,
    )
  }
  const antiferromagnetic = symbols.find((symbol) => ANTIFERROMAGNETIC_ELEMENTS.has(symbol))
  if (metallic && antiferromagnetic) {
    return categorical(
      'antiferromagnetic',
      'interpolated',
      'antiferromagnetic-metal',
      `${antiferromagnetic} orders antiferromagnetically in the bulk`,
    )
  }
  if (entries.length === 1 && CLOSED_SHELL_METALS.has(entries[0].symbol)) {
    return categorical(
      'diamagnetic',
      'derived',
      'closed-shell-metal',
      `${entries[0].symbol} has a closed d shell`,
    )
  }
  if (entries.length === 1 && entries[0].symbol === 'O' && entries[0].count === 2) {
    return categorical('paramagnetic', 'interpolated', 'oxygen-triplet', 'O2 has two unpaired pi* electrons')
  }

  const openShell = entries.some(
    ({ symbol, element }) =>
      ['transition-metal', 'lanthanide', 'actinide'].includes(element.category) &&
      !CLOSED_SHELL_METALS.has(symbol),
  )
  if (openShell) {
    return categorical(
      'paramagnetic',
      'speculative',
      'open-shell-metal',
      'partially filled d or f shells leave unpaired electrons',
    )
  }

  const valence = entries.reduce(
    (sum, { count, element }) => sum + count * element.valenceElectrons,
    0,
  )
  if (valence % 2 !== 0) {
    return categorical(
      'paramagnetic',
      'interpolated',
      'odd-valence-electrons',
      'an odd electron count leaves at least one unpaired electron',
    )
  }
  return categorical(
    'diamagnetic',
    'interpolated',
    'even-valence-electrons',
    'an even electron count pairs up in the closed-shell heuristic',
  )
}

/* -------------------------------------------------------------------------- */
/* Colour                                                                     */
/* -------------------------------------------------------------------------- */

const CLASS_BASE_COLOR: Record<MaterialClass, RGB> = {
  metal: [198, 202, 208],
  alloy: [190, 195, 202],
  intermetallic: [182, 187, 196],
  salt: [245, 245, 248],
  acid: [240, 248, 245],
  base: [245, 245, 240],
  ceramic: [238, 238, 235],
  polymer: [240, 240, 230],
  'glass-former': [232, 240, 245],
  semiconductor: [120, 125, 130],
  insulator: [245, 245, 248],
  'inert-gas': [235, 245, 255],
  unknown: [180, 180, 180],
}

const CLASS_TINT: Record<MaterialClass, number> = {
  metal: 0.25,
  alloy: 0.25,
  intermetallic: 0.25,
  salt: 0.2,
  acid: 0.15,
  base: 0.15,
  ceramic: 0.18,
  polymer: 0.2,
  'glass-former': 0.15,
  semiconductor: 0.3,
  insulator: 0.25,
  'inert-gas': 0.3,
  unknown: 0,
}

function hexToRgb(hex: string): RGB {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]
}

function rgbToHex([r, g, b]: RGB): string {
  return `#${[r, g, b]
    .map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0'))
    .join('')}`
}

function mixToward(from: RGB, to: RGB, amount: number): RGB {
  return from.map((value, index) => value + (to[index] - value) * amount) as RGB
}

function elementColor(entries: Fact[]): RGB {
  let r = 0
  let g = 0
  let b = 0
  let weight = 0
  for (const { count, element } of entries) {
    const [er, eg, eb] = hexToRgb(element.cpkColor)
    r += er * count
    g += eg * count
    b += eb * count
    weight += count
  }
  if (weight === 0) return [200, 200, 200]
  return [r / weight, g / weight, b / weight]
}

function hueOf([r, g, b]: RGB): number {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  if (delta === 0) return 0
  let hue: number
  if (max === r) hue = ((g - b) / delta) % 6
  else if (max === g) hue = (b - r) / delta + 2
  else hue = (r - g) / delta + 4
  return (hue * 60 + 360) % 360
}

function hueName(hue: number): string {
  if (hue < 15 || hue >= 345) return 'red'
  if (hue < 45) return 'orange'
  if (hue < 70) return 'yellow'
  if (hue < 160) return 'green'
  if (hue < 195) return 'cyan'
  if (hue < 255) return 'blue'
  if (hue < 290) return 'violet'
  return 'magenta'
}

function nameColor(rgb: RGB): string {
  const max = Math.max(...rgb)
  const min = Math.min(...rgb)
  const lightness = (max + min) / 2 / 255
  const chroma = (max - min) / Math.max(max, 1)

  if (lightness > 0.85 && chroma < 0.15) return 'white'
  if (lightness < 0.18) return 'black'
  if (chroma < 0.18) {
    return lightness > 0.6 ? 'light grey' : lightness > 0.3 ? 'grey' : 'dark grey'
  }
  const base = hueName(hueOf(rgb))
  if (lightness > 0.78) return `pale ${base}`
  if (lightness < 0.32) return `dark ${base}`
  return base
}

function estimateColor(entries: Fact[], material: MaterialResult): ColorEstimate {
  const materialClass = material.materialClass.value
  const blended = mixToward(
    CLASS_BASE_COLOR[materialClass],
    elementColor(entries),
    CLASS_TINT[materialClass],
  )
  return {
    name: nameColor(blended),
    hex: rgbToHex(blended),
    confidence: entries.length === 1 ? 'interpolated' : 'speculative',
    source: 'CPK element colours tinted onto a material-class base colour',
    note: 'display hint only - real colour depends on particle size, surface and impurities',
  }
}

/* -------------------------------------------------------------------------- */
/* Transparency, refractive index, absorption                                 */
/* -------------------------------------------------------------------------- */

function estimateTransparency(material: MaterialResult): CategoricalMetric<Transparency> {
  const phase = material.phase.value
  if (phase === 'gas') {
    return categorical('transparent', 'derived', 'gas-phase', 'gases are transparent at ordinary thickness')
  }
  if (phase === 'plasma' || phase === 'unknown') {
    return categorical('unknown', 'unknown', 'phase-not-modelled', `transparency of a ${phase} material is not modelled`)
  }

  switch (material.materialClass.value) {
    case 'metal':
    case 'alloy':
    case 'intermetallic':
    case 'semiconductor':
      return categorical('opaque', 'speculative', 'free-carriers-or-small-gap', 'free carriers absorb and reflect light')
    case 'salt':
      return categorical('transparent', 'speculative', 'ionic-crystal', 'single crystals are transparent; powders scatter')
    case 'ceramic':
      return categorical('translucent', 'speculative', 'network-solid', 'thin sections transmit light')
    case 'glass-former':
      return categorical('transparent', 'speculative', 'amorphous-network', 'glass is transparent')
    case 'polymer':
      return categorical('translucent', 'speculative', 'polymer-chain', 'thin films are often translucent')
    case 'acid':
    case 'base':
      return categorical('transparent', 'speculative', 'molecular-solid', 'molecular solids are usually transparent')
    case 'insulator':
      return categorical('transparent', 'speculative', 'large-gap', 'a large gap leaves visible light unabsorbed')
    case 'inert-gas':
      return categorical('transparent', 'derived', 'noble-gas', 'closed-shell atoms do not absorb visible light')
    default:
      return categorical('unknown', 'unknown', 'unknown-material', 'no transparency rule applies')
  }
}

function estimateRefractiveIndex(
  material: MaterialResult,
  conductivity: CategoricalMetric<ConductivityClass>,
  bonding: BondResult,
): Metric {
  const phase = material.phase.value
  if (conductivity.value === 'conductor') {
    return unknownMetric('', 'refractive index', 'metals reflect rather than refract')
  }
  if (phase === 'gas' || phase === 'plasma') {
    return metric(1.0003, '', 'derived', 'gases refract only weakly (n ≈ 1)')
  }
  if (phase === 'unknown') {
    return unknownMetric('', 'refractive index', 'the phase is unknown')
  }

  const ionic = maxIonicCharacter(bonding) / 100
  const materialClass = material.materialClass.value
  switch (materialClass) {
    case 'semiconductor':
      return metric(3.4, '', 'speculative', 'typical semiconductor refractive index')
    case 'ceramic':
      return metric(Number((1.7 + 0.3 * ionic).toFixed(2)), '', 'speculative', 'ionic network oxide estimate')
    case 'salt':
      return metric(Number((1.45 + 0.2 * ionic).toFixed(2)), '', 'speculative', 'ionic crystal estimate')
    case 'glass-former':
      return metric(1.5, '', 'speculative', 'silicate glass is about 1.5')
    case 'polymer':
      return metric(1.5, '', 'speculative', 'typical organic polymer')
    case 'acid':
    case 'base':
      return metric(1.4, '', 'speculative', 'molecular solid / liquid estimate')
    case 'insulator':
      return metric(1.35, '', 'speculative', 'molecular insulator estimate')
    case 'inert-gas':
      return metric(1.0003, '', 'interpolated', 'noble gases refract only weakly')
    default:
      return unknownMetric('', 'refractive index', 'no refractive-index rule applies')
  }
}

function estimateAbsorptionEdge(
  bandGap: Metric,
  conductivity: CategoricalMetric<ConductivityClass>,
): Metric {
  if (conductivity.value === 'conductor') {
    return unknownMetric('nm', 'absorption edge', 'conductors reflect and absorb broadly')
  }
  const gap = bandGap.value
  if (gap === null || gap <= 0) {
    return unknownMetric('nm', 'absorption edge', 'no band gap estimate')
  }
  return metric(
    Number((1240 / gap).toFixed(0)),
    'nm',
    bandGap.confidence,
    'E = hc / lambda, using the estimated band gap',
  )
}

/* -------------------------------------------------------------------------- */
/* Fluorescence and piezoelectricity hints                                     */
/* -------------------------------------------------------------------------- */

function estimateFluorescence(
  entries: Fact[],
  material: MaterialResult,
  bandGap: Metric,
): CategoricalMetric<HintLevel> {
  const materialClass = material.materialClass.value
  if (materialClass === 'inert-gas') {
    return categorical('possible', 'speculative', 'noble-gas-discharge', 'noble gases glow under electrical discharge')
  }
  if (CONDUCTING_CLASSES.has(materialClass)) {
    return categorical('unlikely', 'speculative', 'metal-quenching', 'metals quench excited states')
  }
  if (entries.some(({ element }) => element.category === 'lanthanide')) {
    return categorical('likely', 'speculative', 'lanthanide-emission', 'f-f transitions make common phosphors')
  }
  if (
    (materialClass === 'ceramic' || materialClass === 'salt' || materialClass === 'glass-former') &&
    (bandGap.value ?? 0) > 3
  ) {
    return categorical('possible', 'speculative', 'wide-gap-solid', 'a wide gap allows radiative recombination')
  }
  return categorical('unknown', 'unknown', 'no-fluorescence-rule', 'no fluorescence rule applies')
}

function estimatePiezoelectric(material: MaterialResult): CategoricalMetric<HintLevel> {
  switch (material.materialClass.value) {
    case 'metal':
    case 'alloy':
    case 'intermetallic':
    case 'inert-gas':
      return categorical('unlikely', 'speculative', 'centrosymmetric-or-conductor', 'metals and inert gases do not polarise')
    case 'ceramic':
    case 'salt':
    case 'semiconductor':
      return categorical('possible', 'speculative', 'non-centrosymmetric-crystal', 'many crystals in this class are piezoelectric')
    case 'glass-former':
    case 'polymer':
      return categorical('possible', 'speculative', 'amorphous-or-chain', 'some glasses and polymers are piezoelectric')
    default:
      return categorical('unknown', 'unknown', 'no-piezoelectric-rule', 'no piezoelectric rule applies')
  }
}

/* -------------------------------------------------------------------------- */
/* Entry point                                                                */
/* -------------------------------------------------------------------------- */

export function classifyElectronic({
  mix,
  bonding,
  material,
}: ElectronicInput): ElectronicResult {
  const entries: Fact[] = []
  const missing: string[] = []
  for (const entry of normalizeMix(mix).entries) {
    const element = elementsBySymbol.get(entry.symbol)
    if (element) entries.push({ symbol: entry.symbol, count: entry.count, element })
    else missing.push(entry.symbol)
  }

  const conductivity = estimateConductivity(entries, material)
  const bandGap = estimateBandGap(conductivity, entries, bonding, material)

  const warnings: EngineWarning[] = []
  if (entries.length === 0) {
    warnings.push({
      code: 'missing-property',
      severity: 'info',
      title: 'Nothing to estimate',
      message: missing.length > 0
        ? `No dataset entry for ${missing.join(', ')}; electronic properties are unknown.`
        : 'The mix has no elements; electronic properties are unknown.',
      why: 'Electronic estimates need at least one known element.',
      changes: [],
    })
  }

  return {
    conductivity,
    bandGapEv: bandGap,
    magnetism: estimateMagnetism(entries, material),
    color: estimateColor(entries, material),
    transparency: estimateTransparency(material),
    refractiveIndex: estimateRefractiveIndex(material, conductivity, bonding),
    absorptionEdgeNm: estimateAbsorptionEdge(bandGap, conductivity),
    fluorescence: estimateFluorescence(entries, material, bandGap),
    piezoelectric: estimatePiezoelectric(material),
    warnings,
  }
}
