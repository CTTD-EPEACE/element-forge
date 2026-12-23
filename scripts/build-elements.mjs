#!/usr/bin/env node
/**
 * Builds src/data/elements.json from public periodic-table sources.
 *
 * Usage: node scripts/build-elements.mjs
 *
 * Raw inputs are cached in .cache/ (gitignored). Delete the cache to
 * re-download. Element facts are not copyrightable; sources are attributed
 * per field in each element's `provenance` map.
 *
 * Sources:
 * - Bowserinator/Periodic-Table-JSON (physical properties, configuration, radii)
 * - PubChem PUG REST periodic table (oxidation states, CPK colors, fallbacks)
 * - scripts/data/abundance.mjs (curated Earth abundance, isotopes, commodities)
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ABUNDANCE_SOURCES,
  ATMOSPHERE_PPM,
  COMMODITY,
  CRUST_PPM,
  MOST_ABUNDANT_ISOTOPE,
  OCEAN_PPM,
} from './data/abundance.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const cacheDir = path.join(root, '.cache')

const SOURCES = {
  ptj: {
    file: 'PeriodicTableJSON.json',
    url: 'https://raw.githubusercontent.com/Bowserinator/Periodic-Table-JSON/master/PeriodicTableJSON.json',
  },
  pubchem: {
    file: 'pubchem-elements.json',
    url: 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON',
  },
}

/** kJ/mol per eV. */
const KJ_PER_EV = 96.48533212

async function loadSource(key) {
  const { file, url } = SOURCES[key]
  const filePath = path.join(cacheDir, file)

  if (existsSync(filePath)) {
    return JSON.parse(await readFile(filePath, 'utf8'))
  }

  console.log(`Downloading ${url}`)
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status} ${response.statusText}`)
  }
  const text = await response.text()
  await mkdir(cacheDir, { recursive: true })
  await writeFile(filePath, text)
  return JSON.parse(text)
}

const round = (value, digits = 4) => (value === null ? null : Number(value.toFixed(digits)))
const toNumber = (value) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null
/** Some source fields are arrays of values (e.g. radii); take the first number. */
const firstNumber = (value) => {
  if (Array.isArray(value)) {
    for (const item of value) {
      const number = toNumber(item)
      if (number !== null) return number
    }
    return null
  }
  return toNumber(value)
}
const toText = (value) =>
  typeof value === 'string' && value.trim() ? value.trim() : null

function mapCategory(raw, group) {
  if (group === 17) return 'halogen'

  const direct = {
    'alkali metal': 'alkali-metal',
    'alkaline earth metal': 'alkaline-earth-metal',
    'transition metal': 'transition-metal',
    'post-transition metal': 'post-transition-metal',
    metalloid: 'metalloid',
    'diatomic nonmetal': 'nonmetal',
    'polyatomic nonmetal': 'nonmetal',
    'noble gas': 'noble-gas',
    lanthanide: 'lanthanide',
    actinide: 'actinide',
  }
  if (direct[raw]) return direct[raw]

  // Predicted categories for superheavy elements.
  if (raw?.includes('alkali metal')) return 'alkali-metal'
  if (raw?.includes('noble gas')) return 'noble-gas'
  if (raw?.includes('transition metal')) return 'transition-metal'
  if (raw?.includes('post-transition metal')) return 'post-transition-metal'
  if (raw?.includes('metalloid')) return 'metalloid'
  return 'unknown'
}

function mapPhase(raw) {
  const value = raw?.toLowerCase()
  return value === 'solid' || value === 'liquid' || value === 'gas' ? value : 'unknown'
}

/** Valence electrons from group/block. Documented outer-shell approximation. */
function valenceElectrons(symbol, group) {
  if (symbol === 'He') return 2
  if (group === null) return 3
  if (group <= 2) return group
  if (group >= 13) return group - 10
  return group
}

/** Curated informational hazard markers - explicitly not a safety assessment. */
const EXTRA_HAZARDS = {
  H: ['flammable'],
  Li: ['corrosive'],
  Na: ['corrosive'],
  K: ['corrosive'],
  Rb: ['corrosive'],
  Cs: ['corrosive'],
  Be: ['toxic'],
  N: ['asphyxiant'],
  O: ['oxidizer'],
  F: ['toxic', 'corrosive', 'oxidizer'],
  Cl: ['toxic', 'oxidizer'],
  Br: ['toxic', 'corrosive'],
  I: ['toxic'],
  P: ['flammable'],
  As: ['toxic'],
  Se: ['toxic'],
  Cd: ['toxic'],
  Sb: ['toxic'],
  Hg: ['toxic'],
  Tl: ['toxic'],
  Pb: ['toxic'],
  Cr: ['toxic'],
  Ni: ['toxic'],
  Co: ['toxic'],
}

const measured = (source, note) => ({
  source,
  confidence: 'measured',
  ...(note ? { note } : {}),
})
const derived = (note) => ({ source: 'derived', confidence: 'derived', note })
const unknown = (note) => ({ source: 'unknown', confidence: 'unknown', note })

/**
 * Provenance for one abundance reservoir. A missing value stays an explicit
 * `null` with unknown confidence; a synthetic element is a derived zero.
 */
function abundanceProvenance(value, reservoir) {
  if (value === null) return unknown(`no published ${reservoir} abundance for this element`)
  if (value === 0) return derived('synthetic element - zero natural abundance')
  const meta = ABUNDANCE_SOURCES[reservoir]
  const trace = value < 0.01
  return {
    source: meta.source,
    confidence: trace ? 'interpolated' : meta.confidence,
    note: trace ? `${meta.note}; trace value, order of magnitude only` : meta.note,
  }
}

const ptj = await loadSource('ptj')
const pubchem = await loadSource('pubchem')

const pubchemColumns = pubchem.Table.Columns.Column
const pubchemBySymbol = new Map(
  pubchem.Table.Row.map((row) => {
    const record = {}
    pubchemColumns.forEach((column, index) => {
      record[column] = row.Cell[index]
    })
    return [record.Symbol, record]
  }),
)

const elements = ptj.elements
  .filter((element) => element.number >= 1 && element.number <= 118)
  .sort((a, b) => a.number - b.number)
  .map((element) => {
    const pc = pubchemBySymbol.get(element.symbol) ?? {}

    const group = Number.isInteger(element.group) ? element.group : null
    const category = mapCategory(element.category, group)

    const electronegativityFromPubChem = toNumber(element.electronegativity_pauling) === null
    const electronegativity =
      toNumber(element.electronegativity_pauling) ?? toNumber(pc.Electronegativity)

    const rawIonization = (element.ionization_energies ?? []).map((value) => value / KJ_PER_EV)
    const ionizationEnergiesEv = rawIonization.length
      ? rawIonization.map((value) => round(value))
      : toNumber(pc.IonizationEnergy) !== null
        ? [round(toNumber(pc.IonizationEnergy))]
        : null

    const electronAffinityEv =
      toNumber(pc.ElectronAffinity) ??
      (toNumber(element.electron_affinity) !== null
        ? round(element.electron_affinity / KJ_PER_EV)
        : null)

    const covalentRadiusPm = firstNumber(element.atomic_radii?.covalent_single)
    const vanDerWaalsFromPtj = firstNumber(element.atomic_radii?.van_der_waals)
    const vanDerWaalsRadiusPm = vanDerWaalsFromPtj ?? toNumber(pc.AtomicRadius)

    const phaseAtStp = mapPhase(element.phase ?? pc.StandardState)

    const meltingPointK = toNumber(element.melt) ?? toNumber(pc.MeltingPoint)
    const boilingPointK = toNumber(element.boil) ?? toNumber(pc.BoilingPoint)
    const densityGcm3 = toNumber(element.density_g_cm3) ?? toNumber(pc.Density)

    const cpkRaw = toText(element['cpk-hex']) ?? toText(pc.CPKHexColor)
    const cpkHex = cpkRaw?.replace('#', '')
    const cpkKnown = Boolean(cpkHex && /^[0-9a-f]{6}$/i.test(cpkHex))
    const cpkColor = cpkKnown ? `#${cpkHex.toLowerCase()}` : '#cccccc'

    const oxidationStateValues = [
      ...new Set(
        String(pc.OxidationStates ?? '')
          .split(',')
          .map((part) => Number.parseInt(part.trim(), 10))
          .filter((value) => Number.isInteger(value) && value >= -8 && value <= 9),
      ),
    ]
    const oxidationStates = oxidationStateValues.length
      ? oxidationStateValues.map((value) => ({ value, occurrence: 'common' }))
      : [{ value: 0, occurrence: 'exotic' }]

    const radioactive = [43, 61].includes(element.number) || element.number >= 84
    const synthetic = [43, 61].includes(element.number) || element.number >= 95
    const occursNaturally = !synthetic

    // Earth abundance (EF-63): curated values; synthetic elements are zero.
    const crustAbundancePpm = synthetic ? 0 : (CRUST_PPM[element.symbol] ?? null)
    const oceanAbundancePpm = synthetic ? 0 : (OCEAN_PPM[element.symbol] ?? null)
    const atmosphereAbundancePpm = synthetic ? 0 : (ATMOSPHERE_PPM[element.symbol] ?? null)

    const isotopes = {
      hasStableIsotope: !radioactive,
      availability: synthetic
        ? 'synthetic-only'
        : radioactive || ((crustAbundancePpm ?? 0) < 0.01 && (atmosphereAbundancePpm ?? 0) < 1)
          ? 'trace'
          : 'common',
      mostAbundant: MOST_ABUNDANT_ISOTOPE[element.symbol] ?? null,
    }
    const commodity = COMMODITY[element.symbol] ?? null

    const hazards = [
      ...new Set([...(radioactive ? ['radioactive'] : []), ...(EXTRA_HAZARDS[element.symbol] ?? [])]),
    ]

    const provenance = {
      atomicNumber: measured('PTJ'),
      symbol: measured('PTJ'),
      name: measured('PTJ'),
      atomicMassU: measured(
        'PTJ',
        element.number >= 95 ? 'mass of the most stable isotope' : undefined,
      ),
      category: measured('PTJ', 'predicted for some superheavy elements'),
      block: measured('PTJ'),
      group: measured('PTJ'),
      period: measured('PTJ'),
      electronConfiguration: measured('PTJ'),
      valenceElectrons: derived('outer-shell approximation from group and block'),
      electronegativityPauling:
        electronegativity !== null
          ? measured(electronegativityFromPubChem ? 'PubChem' : 'PTJ')
          : unknown('Pauling electronegativity is not defined for this element'),
      ionizationEnergiesEv:
        ionizationEnergiesEv !== null
          ? measured('PTJ', 'converted from kJ/mol to eV')
          : unknown('not available'),
      electronAffinityEv:
        electronAffinityEv !== null ? measured('PubChem') : unknown('electron affinity not available'),
      covalentRadiusPm: covalentRadiusPm !== null ? measured('PTJ') : unknown('not available'),
      vanDerWaalsRadiusPm:
        vanDerWaalsRadiusPm !== null
          ? measured(vanDerWaalsFromPtj !== null ? 'PTJ' : 'PubChem')
          : unknown('not available'),
      oxidationStates: measured(
        'PubChem',
        'occurrence is not differentiated; listed states are treated as common',
      ),
      phaseAtStp: measured('PTJ'),
      meltingPointK: meltingPointK !== null ? measured('PTJ') : unknown('not available'),
      boilingPointK: boilingPointK !== null ? measured('PTJ') : unknown('not available'),
      densityGcm3: densityGcm3 !== null ? measured('PTJ') : unknown('not available'),
      occursNaturally: derived('false only for Tc, Pm and Z >= 95'),
      crustAbundancePpm: abundanceProvenance(crustAbundancePpm, 'crust'),
      oceanAbundancePpm: abundanceProvenance(oceanAbundancePpm, 'ocean'),
      atmosphereAbundancePpm: abundanceProvenance(atmosphereAbundancePpm, 'atmosphere'),
      radioactive: derived('Tc, Pm or Z >= 84'),
      synthetic: derived('Tc, Pm or Z >= 95'),
      'isotopes.hasStableIsotope': derived('no stable isotope when the element is radioactive'),
      'isotopes.availability': derived(
        'from natural occurrence, radioactivity and crust / atmosphere abundance',
      ),
      'isotopes.mostAbundant':
        isotopes.mostAbundant !== null
          ? measured('curated isotope table')
          : unknown('most abundant isotope not curated'),
      commodity:
        commodity !== null
          ? {
              source: 'curated commodity hint',
              confidence: 'speculative',
              note: `qualitative USGS-style hint dated ${commodity.asOf}`,
            }
          : unknown('no dated commodity hint'),
      cpkColor: cpkKnown ? measured('PTJ') : unknown('fallback color'),
      hazards: {
        source: 'curated',
        confidence: 'speculative',
        note: 'informational only; not a safety assessment',
      },
    }

    return {
      atomicNumber: element.number,
      symbol: element.symbol,
      name: element.name,
      atomicMassU: element.atomic_mass,
      category,
      block: element.block,
      group,
      period: element.period,
      electronConfiguration: element.electron_configuration,
      valenceElectrons: valenceElectrons(element.symbol, group),
      electronegativityPauling: electronegativity,
      ionizationEnergiesEv,
      electronAffinityEv,
      covalentRadiusPm,
      vanDerWaalsRadiusPm,
      oxidationStates,
      phaseAtStp,
      meltingPointK,
      boilingPointK,
      densityGcm3,
      occursNaturally,
      crustAbundancePpm,
      oceanAbundancePpm,
      atmosphereAbundancePpm,
      radioactive,
      synthetic,
      isotopes,
      commodity,
      cpkColor,
      hazards,
      provenance,
    }
  })

if (elements.length !== 118) {
  throw new Error(`Expected 118 elements, got ${elements.length}`)
}

const dataset = {
  version: '0.2.0',
  generatedAt: new Date().toISOString().slice(0, 10),
  elements,
}

const outputPath = path.join(root, 'src', 'data', 'elements.json')
await writeFile(outputPath, `${JSON.stringify(dataset, null, 2)}\n`)

const missing = (field) => elements.filter((element) => element[field] === null).length
console.log(`Wrote ${path.relative(root, outputPath)}: ${elements.length} elements`)
console.log(
  `Missing values -> electronegativity: ${missing('electronegativityPauling')}, ` +
    `melt: ${missing('meltingPointK')}, boil: ${missing('boilingPointK')}, ` +
    `density: ${missing('densityGcm3')}, electron affinity: ${missing('electronAffinityEv')}`,
)
console.log(
  `Earth abundance known -> crust: ${elements.length - missing('crustAbundancePpm')}, ` +
    `ocean: ${elements.length - missing('oceanAbundancePpm')}, ` +
    `atmosphere: ${elements.length - missing('atmosphereAbundancePpm')}`,
)
