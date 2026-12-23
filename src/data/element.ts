import { z } from 'zod'

/**
 * Confidence in a value. Mirrors docs/METHODOLOGY.md.
 *
 * - measured: directly from a measured dataset value
 * - derived: computed from measured values
 * - interpolated: estimated from periodic trends / nearest neighbours
 * - speculative: rule fired outside its validated range
 * - unknown: no data
 */
export const confidenceSchema = z.enum([
  'measured',
  'derived',
  'interpolated',
  'speculative',
  'unknown',
])
export type Confidence = z.infer<typeof confidenceSchema>

/**
 * Where a value comes from. Every element field should have one entry in the
 * element's `provenance` map, keyed by field path (e.g. "atomicMassU").
 */
export const provenanceSchema = z.object({
  /** Human-readable source, e.g. "CIAAW 2021" or "periodic trend (row 6)". */
  source: z.string().min(1),
  url: z.url().optional(),
  confidence: confidenceSchema,
  note: z.string().optional(),
})
export type Provenance = z.infer<typeof provenanceSchema>

export const ELEMENT_CATEGORIES = [
  'alkali-metal',
  'alkaline-earth-metal',
  'transition-metal',
  'post-transition-metal',
  'metalloid',
  'nonmetal',
  'halogen',
  'noble-gas',
  'lanthanide',
  'actinide',
  'unknown',
] as const
export const elementCategorySchema = z.enum(ELEMENT_CATEGORIES)
export type ElementCategory = z.infer<typeof elementCategorySchema>

/** Phase at standard temperature and pressure (273.15 K, 100 kPa). */
export const PHASES_AT_STP = ['solid', 'liquid', 'gas', 'unknown'] as const
export const phaseAtStpSchema = z.enum(PHASES_AT_STP)
export type PhaseAtStp = z.infer<typeof phaseAtStpSchema>

/** Informational hazard markers - never a safety assessment. */
export const HAZARDS = [
  'toxic',
  'flammable',
  'explosive',
  'radioactive',
  'corrosive',
  'oxidizer',
  'environmental',
  'asphyxiant',
] as const
export const hazardSchema = z.enum(HAZARDS)
export type Hazard = z.infer<typeof hazardSchema>

/**
 * One oxidation state an element is known in. `value` is signed: negative
 * states (H-, O2-, F-) are first-class, not errors.
 */
export const oxidationStateSchema = z.object({
  value: z.number().int().min(-8).max(9),
  occurrence: z.enum(['common', 'uncommon', 'exotic']),
})
export type OxidationState = z.infer<typeof oxidationStateSchema>

/**
 * A periodic-table element.
 *
 * Numeric fields carry their unit in the name (U, eV, pm, K, g/cm3, ppm).
 * A `null` value always means "unknown", never zero.
 */
export const ISOTOPE_AVAILABILITIES = ['common', 'trace', 'synthetic-only'] as const

/** Compact isotope availability summary (EF-63). */
export const isotopeSummarySchema = z.object({
  /** At least one stable (non-radioactive) isotope exists. */
  hasStableIsotope: z.boolean(),
  /** Research / industrial availability of the element's isotopes. */
  availability: z.enum(ISOTOPE_AVAILABILITIES),
  /** Most abundant natural isotope, e.g. "56Fe"; null when not curated. */
  mostAbundant: z
    .string()
    .regex(/^\d{1,3}[A-Z][a-z]{0,2}$/)
    .nullable(),
})
export type IsotopeSummary = z.infer<typeof isotopeSummarySchema>

export const COMMODITY_AVAILABILITIES = [
  'abundant',
  'moderate',
  'scarce',
  'critical',
  'synthetic-only',
] as const

/** Dated, USGS-style commodity hint - optional and clearly dated (EF-63). */
export const commodityAvailabilitySchema = z.object({
  availability: z.enum(COMMODITY_AVAILABILITIES),
  note: z.string().min(1),
  /** Calendar year the hint is dated to. */
  asOf: z.number().int().min(2000).max(2100),
})
export type CommodityAvailability = z.infer<typeof commodityAvailabilitySchema>

export const elementSchema = z.strictObject({
  atomicNumber: z.number().int().min(1).max(118),
  /** 1-3 letters, e.g. "H", "He", "Uue". */
  symbol: z.string().regex(/^[A-Z][a-z]{0,2}$/),
  name: z.string().min(1),
  /** Standard atomic weight in unified atomic mass units. */
  atomicMassU: z.number().positive(),
  category: elementCategorySchema,
  block: z.enum(['s', 'p', 'd', 'f']),
  /** Group 1-18; null for f-block elements that have no IUPAC group. */
  group: z.number().int().min(1).max(18).nullable(),
  period: z.number().int().min(1).max(7),
  /** e.g. "[Ar] 3d10 4s1". */
  electronConfiguration: z.string().min(1),
  valenceElectrons: z.number().int().min(0).max(18),
  /** Pauling electronegativity; null for elements where it is not defined. */
  electronegativityPauling: z.number().min(0).max(4).nullable(),
  /** Successive ionization energies in eV (first, second, ...); null when unknown. */
  ionizationEnergiesEv: z.array(z.number().positive()).nullable(),
  /** Electron affinity in eV; may be negative. Null when unknown. */
  electronAffinityEv: z.number().nullable(),
  covalentRadiusPm: z.number().positive().nullable(),
  vanDerWaalsRadiusPm: z.number().positive().nullable(),
  oxidationStates: z.array(oxidationStateSchema).min(1),
  phaseAtStp: phaseAtStpSchema,
  meltingPointK: z.number().positive().nullable(),
  boilingPointK: z.number().positive().nullable(),
  densityGcm3: z.number().positive().nullable(),
  /** Whether the element occurs naturally on Earth (false for synthetic ones). */
  occursNaturally: z.boolean(),
  /** Abundance in Earth's crust in parts per million by mass (0 for synthetic). */
  crustAbundancePpm: z.number().nonnegative().nullable(),
  /** Abundance in seawater in ppm by mass. */
  oceanAbundancePpm: z.number().nonnegative().nullable(),
  /** Abundance in the atmosphere in ppm by volume. */
  atmosphereAbundancePpm: z.number().nonnegative().nullable(),
  radioactive: z.boolean(),
  /** Made only in reactors / accelerators, never found in nature. */
  synthetic: z.boolean(),
  /** Isotope availability summary (EF-63). */
  isotopes: isotopeSummarySchema,
  /** Dated commodity hint, or null when not curated (EF-63). */
  commodity: commodityAvailabilitySchema.nullable(),
  /** CPK-style display color, e.g. "#ffffff". */
  cpkColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  hazards: z.array(hazardSchema),
  /** Field path -> provenance. Unlisted fields are implicitly unknown. */
  provenance: z.record(z.string(), provenanceSchema),
})
export type Element = z.infer<typeof elementSchema>

/**
 * A versioned element dataset. Atomic numbers and symbols must be unique.
 * The full 118-element dataset is populated in EF-05.
 */
export const elementDatasetSchema = z
  .strictObject({
    /** Semantic version of the dataset, e.g. "1.0.0". */
    version: z.string().min(1),
    /** ISO date (YYYY-MM-DD) of generation, when known. */
    generatedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    elements: z.array(elementSchema).min(1),
  })
  .superRefine((dataset, ctx) => {
    const seenNumbers = new Set<number>()
    const seenSymbols = new Set<string>()

    dataset.elements.forEach((element, index) => {
      if (seenNumbers.has(element.atomicNumber)) {
        ctx.addIssue({
          code: 'custom',
          message: `Duplicate atomic number ${element.atomicNumber} (${element.symbol})`,
          path: ['elements', index, 'atomicNumber'],
        })
      }
      if (seenSymbols.has(element.symbol)) {
        ctx.addIssue({
          code: 'custom',
          message: `Duplicate element symbol ${element.symbol}`,
          path: ['elements', index, 'symbol'],
        })
      }
      seenNumbers.add(element.atomicNumber)
      seenSymbols.add(element.symbol)
    })
  })
export type ElementDataset = z.infer<typeof elementDatasetSchema>
