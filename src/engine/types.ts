/**
 * Engine contracts (EF-11).
 *
 * These types are the boundary between the rule engine, the Web Worker and
 * the UI. Everything here is JSON-serialisable and every numeric metric
 * carries its own confidence and source, so the UI can always explain where a
 * number came from.
 *
 * Conventions:
 * - `value: null` means unknown. It never means zero.
 * - No combination is rejected. Exotic inputs still produce a result, with
 *   warnings attached.
 * - Ranges are [min, max] pairs, inclusive.
 */

import type { Confidence, ElementCategory, Hazard } from '../data/element'
import type { ExperimentConditions } from './conditions'
import type { ElementMix } from './mix'

/** A scalar estimate with provenance. `null` means unknown, never zero. */
export interface Metric {
  value: number | null
  /** Unit of `value`, e.g. "eV", "kJ/mol", "pm", "Debye", "K". Empty for ratios. */
  unit: string
  confidence: Confidence
  /** Human-readable source, e.g. "Pauling EN (dataset)" or "VSEPR rule". */
  source: string
  /** Optional explanation, e.g. why a value is unknown. */
  note?: string
}

/** A categorical estimate with provenance. */
export interface CategoricalMetric<T extends string> {
  value: T
  confidence: Confidence
  source: string
  note?: string
}

/* -------------------------------------------------------------------------- */
/* Bonding                                                                    */
/* -------------------------------------------------------------------------- */

export const BOND_TYPES = [
  'ionic',
  'polar-covalent',
  'covalent',
  'metallic',
  'coordinate',
  'hydrogen',
  'unknown',
] as const
export type BondType = (typeof BOND_TYPES)[number]

export interface BondEstimate {
  /** Element symbols in canonical order, e.g. ["Na", "Cl"]. */
  pair: [string, string]
  type: BondType
  /** Secondary interactions held alongside the primary bond (e.g. hydrogen). */
  secondaryTypes?: BondType[]
  /** Pauling electronegativity difference. */
  electronegativityDelta: Metric
  /** Molecular-orbital bond order (N_b - N_a) / 2. May be negative. */
  bondOrder: Metric
  /** Percent ionic character from the dipole ratio. */
  ionicCharacter: Metric
  /** Estimated bond length in pm. */
  lengthPm: Metric
  /** Estimated bond dissociation energy in kJ/mol. */
  energyKjMol: Metric
  note?: string
}

/* -------------------------------------------------------------------------- */
/* Oxidation                                                                  */
/* -------------------------------------------------------------------------- */

export type OxidationOrigin =
  | 'dataset-common'
  | 'dataset-uncommon'
  | 'dataset-exotic'
  | 'charge-balance'
  | 'forced'

export interface OxidationAssignment {
  symbol: string
  /** Signed state, e.g. +2, -3, 0. */
  state: number
  origin: OxidationOrigin
  confidence: Confidence
  note?: string
}

/* -------------------------------------------------------------------------- */
/* Geometry                                                                   */
/* -------------------------------------------------------------------------- */

export const VSEPR_GEOMETRIES = [
  'linear',
  'trigonal-planar',
  'tetrahedral',
  'trigonal-bipyramidal',
  'octahedral',
  'pentagonal-bipyramidal',
  'unknown',
] as const
export type VseprGeometry = (typeof VSEPR_GEOMETRIES)[number]

export const MOLECULAR_SHAPES = [
  'linear',
  'bent',
  'trigonal-planar',
  'trigonal-pyramidal',
  'tetrahedral',
  'see-saw',
  't-shaped',
  'trigonal-bipyramidal',
  'square-planar',
  'square-pyramidal',
  'octahedral',
  'unknown',
] as const
export type MolecularShape = (typeof MOLECULAR_SHAPES)[number]

/** Crystal-lattice guesses from the structural metrics (EF-19 / EF-28). */
export const LATTICE_TYPES = [
  'fcc',
  'bcc',
  'hcp',
  'diamond',
  'rock-salt',
  'perovskite',
  'simple-cubic',
  'amorphous',
  'unknown',
] as const
export type LatticeType = (typeof LATTICE_TYPES)[number]

export interface MolecularGeometry {
  /** Electron-domain geometry from the steric number. */
  vsepr: VseprGeometry
  /** Actual shape after removing lone pairs. */
  shape: MolecularShape
  /** e.g. "sp", "sp2", "sp3", "sp3d", "sp3d2". */
  hybridisation: string
  stericNumber: number
  bondPairs: number
  lonePairs: number
  /** Ideal bond angle in degrees; null when the geometry has several. */
  idealAngleDeg: number | null
  confidence: Confidence
  source: string
}

/* -------------------------------------------------------------------------- */
/* Warnings and diffs                                                         */
/* -------------------------------------------------------------------------- */

export const WARNING_CODES = [
  'exotic-oxidation-state',
  'negative-bond-order',
  'charge-imbalance',
  'octet-violation',
  'electron-deficient',
  'noble-gas-reactivity',
  'radioactive-input',
  'synthetic-only',
  'missing-electronegativity',
  'missing-property',
  'high-stoichiometry',
] as const
export type WarningCode = (typeof WARNING_CODES)[number]

export type WarningSeverity = 'info' | 'caution' | 'exotic'

/** One before/after pair, used to drive the 3D diff animation. */
export interface WarningChange {
  /** Dotted path into the result, e.g. "bonds[0].bondOrder". */
  path: string
  label: string
  before: number | null
  after: number | null
}

export interface EngineWarning {
  code: WarningCode
  severity: WarningSeverity
  title: string
  message: string
  /** Why the rule fired, in plain language. */
  why: string
  /** What changed because of it - the animation diffs these. */
  changes: WarningChange[]
  /** Elements involved, when the rule knows them (drives the 3D halo). */
  atoms?: string[]
  /** Stable key for the explanation template (EF-42). */
  explanationKey?: string
}

/* -------------------------------------------------------------------------- */
/* Scoring, circumstances, reality check                                       */
/* -------------------------------------------------------------------------- */

export interface SuccessFactor {
  id: string
  label: string
  /** -1 (counts against) .. +1 (counts for). */
  weight: number
  /** weight * normalised input, summed into the plausibility score. */
  contribution: number
  detail: string
}

export interface ReactionCircumstances {
  temperatureK: Metric
  pressureKPa: Metric
  /** Catalyst or "none"; null when unknown. */
  catalyst: string | null
  /** e.g. "inert atmosphere", "aqueous"; null when unknown. */
  environment: string | null
  note: string
}

export const REALITY_VERDICTS = [
  'naturally-occurring',
  'lab-synthesizable',
  'extreme-conditions',
  'theoretical',
] as const
export type RealityVerdict = (typeof REALITY_VERDICTS)[number]

/** One weighted input to the synthesis-feasibility score. */
export interface RealityFactor {
  id: string
  label: string
  /** Weight in the feasibility score. */
  weight: number
  /** Normalised input in 0..1. */
  value: number
  /** weight * value. */
  contribution: number
  detail: string
}

export interface RealityCheck {
  verdict: CategoricalMetric<RealityVerdict>
  /** 0..1 - how plausible it is that this can be synthesised. */
  synthesisFeasibility: Metric
  /** 0..1 - how likely it occurs in nature. */
  naturalOccurrence: Metric
  /** 0..1 - abundance-weighted resource availability. */
  resourceAvailability: Metric
  /** 0..1 - cost pressure (1 = very expensive inputs). */
  costPressure: Metric
  /** Symbols that are scarce, synthetic or radioactive. */
  limitingElements: string[]
  /** Conditions needed to make it. */
  circumstances: ReactionCircumstances
  /** Weighted factors behind the score. */
  factors: RealityFactor[]
  /** Plain-language reasons for the verdict. */
  reasons: string[]
  explanation: string
}

/** Chemistry verdict reconciled with the reality check (EF-67). */
export interface VerdictReconciliation {
  /** Chemistry-side label, e.g. "stable and plausible". */
  chemistry: string
  chemistryPositive: boolean
  /** Reality-side verdict from EF-64. */
  reality: RealityVerdict
  realityPositive: boolean
  /** True when the two stories disagree. */
  mismatch: boolean
  /** Concrete reasons behind the reality verdict. */
  reasons: string[]
  /** Ready-to-display one-paragraph narrative. */
  narrative: string
  confidence: Confidence
}

/* -------------------------------------------------------------------------- */
/* Aggregates                                                                 */
/* -------------------------------------------------------------------------- */

export const MATERIAL_CLASSES = [
  'metal',
  'alloy',
  'intermetallic',
  'salt',
  'acid',
  'base',
  'ceramic',
  'polymer',
  'glass-former',
  'semiconductor',
  'insulator',
  'inert-gas',
  'unknown',
] as const
export type MaterialClass = (typeof MATERIAL_CLASSES)[number]

/** Phase of the material at the user's conditions (EF-20). */
export const MATERIAL_PHASES = ['solid', 'liquid', 'gas', 'plasma', 'unknown'] as const
export type MaterialPhase = (typeof MATERIAL_PHASES)[number]

/** One classification rule that fired, kept for explanation and debugging. */
export interface ClassificationRule {
  /** Stable machine id, e.g. "metal-halide". */
  id: string
  /** Plain-language explanation of what fired. */
  description: string
  /** Class this rule argued for. */
  materialClass: MaterialClass
  /** 0..1 strength of the argument. */
  weight: number
}

/** Material class, phase and physical estimates (EF-20). */
export interface MaterialClassification {
  materialClass: CategoricalMetric<MaterialClass>
  phase: CategoricalMetric<MaterialPhase>
  densityGcm3: Metric
  /** Mohs-scale hardness; unknown for gases and plasmas. */
  hardnessMohs: Metric
  /** Rules that fired, strongest first. */
  rules: ClassificationRule[]
  /** Combined 0..1 score per class - drives the nearest-analog fallback. */
  scores: Partial<Record<MaterialClass, number>>
  /** Closest class when the result is unknown; null when nothing scored. */
  nearestAnalog: MaterialClass | null
}

/* -------------------------------------------------------------------------- */
/* States of matter                                                           */
/* -------------------------------------------------------------------------- */

export const MATTER_STATES = ['solid', 'liquid', 'gas', 'plasma'] as const
export type MatterState = (typeof MATTER_STATES)[number]

export const BONDING_FORMS = [
  'lattice',
  'metallic',
  'ionic-mobile',
  'molecular',
  'atomic',
  'ionized',
  'unknown',
] as const
export type BondingForm = (typeof BONDING_FORMS)[number]

/** How the bonding looks in one state of matter. */
export interface StateBonding {
  state: MatterState
  form: BondingForm
  label: string
  /** 0..1 - fraction of chemical bonds retained in this state. */
  bondRetention: number
  carriers: 'none' | 'ions' | 'electrons' | 'both' | 'molecules'
  explanation: string
  confidence: Confidence
}

export interface StateBondingOverview {
  /** State implied by the current conditions. */
  current: MatterState
  states: StateBonding[]
}

/* -------------------------------------------------------------------------- */
/* Electronic, magnetic and optical properties                                */
/* -------------------------------------------------------------------------- */

export const CONDUCTIVITY_CLASSES = [
  'conductor',
  'semiconductor',
  'insulator',
  'unknown',
] as const
export type ConductivityClass = (typeof CONDUCTIVITY_CLASSES)[number]

export const MAGNETIC_ORDERS = [
  'ferromagnetic',
  'antiferromagnetic',
  'paramagnetic',
  'diamagnetic',
  'unknown',
] as const
export type MagneticOrder = (typeof MAGNETIC_ORDERS)[number]

export const TRANSPARENCIES = ['transparent', 'translucent', 'opaque', 'unknown'] as const
export type Transparency = (typeof TRANSPARENCIES)[number]

/** How likely an optical effect is - a hint, never a measurement. */
export const HINT_LEVELS = ['likely', 'possible', 'unlikely', 'unknown'] as const
export type HintLevel = (typeof HINT_LEVELS)[number]

/** Estimated colour as a name plus a hex hint for the 3D scene. */
export interface ColorEstimate {
  /** Human-readable colour name, e.g. "pale green". */
  name: string
  /** Lowercase hex hint, e.g. "#c8e6c9". */
  hex: string
  confidence: Confidence
  source: string
  note?: string
}

/** The "invisible" properties: electronic, magnetic and optical (EF-21). */
export interface ElectronicProperties {
  conductivity: CategoricalMetric<ConductivityClass>
  /** Estimated band gap in eV; 0 for a conductor, null when unknown. */
  bandGapEv: Metric
  magnetism: CategoricalMetric<MagneticOrder>
  color: ColorEstimate
  transparency: CategoricalMetric<Transparency>
  /** Refractive index; unknown for conductors (they reflect). */
  refractiveIndex: Metric
  /** Absorption edge in nm derived from the band gap (E = hc / lambda). */
  absorptionEdgeNm: Metric
  fluorescence: CategoricalMetric<HintLevel>
  piezoelectric: CategoricalMetric<HintLevel>
}

/* -------------------------------------------------------------------------- */
/* Reactivity                                                                 */
/* -------------------------------------------------------------------------- */

export const ACID_BASE_CHARACTERS = [
  'acidic',
  'basic',
  'amphoteric',
  'neutral',
  'unknown',
] as const
export type AcidBaseCharacter = (typeof ACID_BASE_CHARACTERS)[number]

export const REDOX_CHARACTERS = [
  'strong-oxidizer',
  'oxidizer',
  'redox-active',
  'reducer',
  'strong-reducer',
  'inert',
  'unknown',
] as const
export type RedoxCharacter = (typeof REDOX_CHARACTERS)[number]

/** One "this reacts with that" hint, always with its rule and confidence. */
export interface IncompatibilityHint {
  id: string
  /** What it reacts with, e.g. "water", "air", "halogen". */
  trigger: string
  severity: WarningSeverity
  message: string
  /** Rule that produced the hint. */
  source: string
  confidence: Confidence
}

/** Chemical behaviour: reactivity, redox, acid/base, catalysis, corrosion (EF-22). */
export interface ReactivityProperties {
  /** 0..1 - how readily the combination reacts (0 inert, 1 violent). */
  reactivityIndex: Metric
  redox: CategoricalMetric<RedoxCharacter>
  acidBase: CategoricalMetric<AcidBaseCharacter>
  /** 0..1 - likelihood of catalysing a reaction. */
  catalyticPotential: Metric
  /** 0..1 - resistance to oxidation / corrosion. */
  corrosionResistance: Metric
  /** Known hostile pairings inside the mix. */
  incompatibilities: IncompatibilityHint[]
}

/* -------------------------------------------------------------------------- */
/* Hazards                                                                    */
/* -------------------------------------------------------------------------- */

export const HAZARD_SEVERITIES = ['info', 'caution', 'danger', 'extreme'] as const
export type HazardSeverity = (typeof HAZARD_SEVERITIES)[number]

/** Compound-level risks that go beyond the per-element dataset hazards. */
export const COMPOUND_RISKS = [
  'incompatible',
  'fire-risk',
  'asphyxiation',
  'unstable-mixture',
] as const
export type CompoundRisk = (typeof COMPOUND_RISKS)[number]
export type HazardKind = Hazard | CompoundRisk

/** One informational hazard marker. Never a safety assessment. */
export interface HazardFlag {
  id: string
  kind: HazardKind
  label: string
  severity: HazardSeverity
  /** Elements or rules that raised the flag. */
  sources: string[]
  confidence: Confidence
  message: string
}

export interface HazardReport {
  flags: HazardFlag[]
  /** Worst severity across the flags; "info" when there are none. */
  overallSeverity: HazardSeverity
  /** Always present: flags are informational, never safety advice. */
  disclaimer: string
}

/* -------------------------------------------------------------------------- */
/* Circumstance triggers                                                      */
/* -------------------------------------------------------------------------- */

export const TRIGGER_KINDS = [
  'water',
  'moisture',
  'air',
  'acid',
  'base',
  'heat',
  'light',
  'pressure',
  'catalyst',
  'inert-atmosphere',
  'electric-current',
] as const
export type TriggerKind = (typeof TRIGGER_KINDS)[number]

export const KINETICS = ['spontaneous', 'needs-activation', 'inert'] as const
export type Kinetics = (typeof KINETICS)[number]

/** One circumstance under which the combination reacts. Information only. */
export interface TriggerHint {
  id: string
  kind: TriggerKind
  severity: HazardSeverity
  kinetics: Kinetics
  confidence: Confidence
  /** Rule that produced the trigger. */
  source: string
  explanation: string
  /** Flammable / explosive range hint, when relevant. */
  range?: string
}

export interface TriggerReport {
  triggers: TriggerHint[]
  /** True when nothing in the combination is triggered (e.g. a noble gas). */
  inert: boolean
  /** Permanent information-only disclaimer, shared with the hazard flags. */
  disclaimer: string
}

/* -------------------------------------------------------------------------- */
/* Confidence and provenance                                                  */
/* -------------------------------------------------------------------------- */

/** One metric contributing to the aggregate confidence. */
export interface ConfidenceEntry {
  id: string
  label: string
  confidence: Confidence
  /** Whether this metric produced a value at all. */
  known: boolean
}

export interface ConfidenceSummary {
  /** Worst confidence among the known entries (the weakest link). */
  weakest: Confidence
  /** Fraction of entries that produced a value (0..1). */
  coverage: number
  /** Aggregate confidence after applying coverage penalties. */
  aggregate: Confidence
  /** Per-entry breakdown, in evaluation order. */
  entries: ConfidenceEntry[]
  /** Plain-language explanation of the aggregate. */
  explanation: string
}

/** One property compared against a reference compound. */
export interface AnalogProperty {
  property: string
  query: number
  candidate: number
  /** Absolute difference after normalisation (0 = identical). */
  delta: number
}

/** Nearest known compound in property space. */
export interface NearestAnalog {
  id: string
  label: string
  /** Normalised Euclidean distance; lower is closer. */
  distance: number
  /** Shared properties, closest first. */
  properties: AnalogProperty[]
}

export interface ProvenanceEntry {
  id: string
  label: string
  kind: 'dataset' | 'rule' | 'model' | 'interpolation'
  detail: string
}

export interface ProvenanceReport {
  engineVersion: string
  datasetVersion: string
  entries: ProvenanceEntry[]
}

/** Aggregate confidence, nearest analog and provenance for one result. */
export interface ConfidenceReport {
  summary: ConfidenceSummary
  nearestAnalog: NearestAnalog | null
  provenance: ProvenanceReport
}

/* -------------------------------------------------------------------------- */
/* Electron shifts                                                            */
/* -------------------------------------------------------------------------- */

/** One bond's signed electron shift, with provenance. */
export interface ElectronShift {
  /** Element symbols in canonical order. Positive shift = toward the second. */
  pair: [string, string]
  /** Signed electrons moved toward the second atom (negative = toward the first). */
  shift: number
  bondOrder: number
  /** True when the shift contradicts electronegativity or uses an exotic state. */
  exotic: boolean
  confidence: Confidence
  source: string
}

export interface ElectronShiftResult {
  bonds: ElectronShift[]
  /** Accumulated partial charge per element symbol (per-atom average, electrons). */
  partialCharges: Record<string, number>
  /** Sum of count x partialCharge; must be ~0 if charge is conserved. */
  netCharge: number
  conserved: boolean
  /** Elements whose bonds carry an exotic shift. */
  exoticElements: string[]
}

/* -------------------------------------------------------------------------- */
/* Explanations                                                               */
/* -------------------------------------------------------------------------- */

export const EXPLANATION_CATEGORIES = [
  'bonding',
  'oxidation',
  'thermodynamics',
  'structure',
  'material',
  'reactivity',
  'safety',
  'reality',
  'confidence',
  'general',
] as const
export type ExplanationCategory = (typeof EXPLANATION_CATEGORIES)[number]

/** One plain-language explanation of a rule, warning or change. */
export interface Explanation {
  id: string
  category: ExplanationCategory
  /** Human-readable sentence(s). Never empty. */
  text: string
  confidence: Confidence
  /** Rule / warning code / diff path that produced it. */
  source: string
  /** True when the language is deliberately hedged. */
  hedged: boolean
}

export interface ExplanationGroup {
  category: ExplanationCategory
  explanations: Explanation[]
}

export interface ElementSummary {
  symbol: string
  name: string
  category: ElementCategory
  atomicNumber: number
}

export interface CombinationMetrics {
  /** Net formal charge of the proposed formula; 0 is neutral. */
  netCharge: Metric
  /** Total electronic energy estimate in eV. */
  totalEnergyEv: Metric
  /** Reaction enthalpy estimate in kJ/mol (negative = exothermic). */
  enthalpyKjMol: Metric
  /** Gibbs free energy estimate in kJ/mol. */
  gibbsKjMol: Metric
  /** Entropy estimate in J/(mol*K). */
  entropyJmolK: Metric
  /** Heat released / absorbed estimate in kJ. */
  heatKj: Metric
}

/**
 * The full output for one element combination. Every field is required so
 * consumers never guess; unknown data is an explicit `null` metric.
 */
export interface CombinationResult {
  mix: ElementMix
  /** Hill-style formula string, e.g. "H2O", "C2H6O". */
  formula: string
  /** Conditions the run was evaluated at (EF-39). */
  conditions: ExperimentConditions
  elements: ElementSummary[]
  bondType: CategoricalMetric<BondType>
  /** Material class, phase and physical estimates (EF-20). */
  material: MaterialClassification
  /** Bonding in each state of matter (solid / liquid / gas / plasma). */
  stateBonding: StateBondingOverview
  /** Electronic, magnetic and optical estimates (EF-21). */
  electronic: ElectronicProperties
  /** Chemical behaviour estimates (EF-22). */
  reactivity: ReactivityProperties
  oxidation: OxidationAssignment[]
  bonds: BondEstimate[]
  geometry: MolecularGeometry
  metrics: CombinationMetrics
  /** 0..1 ranking score, not a probability. */
  plausibility: Metric
  successFactors: SuccessFactor[]
  /** Reality-check verdict, feasibility, resources and required conditions (EF-64). */
  reality: RealityCheck
  /** Chemistry verdict reconciled with reality (EF-67). */
  verdict: VerdictReconciliation
  /** Signed electron shifts and accumulated partial charges (EF-34). */
  electronShifts: ElectronShiftResult
  warnings: EngineWarning[]
  /** Informational hazard flags with severity and a permanent disclaimer (EF-23). */
  hazards: HazardReport
  /** Circumstance triggers (water, air, heat, ...) with severity and kinetics (EF-65). */
  triggers: TriggerReport
  /** Aggregate confidence, nearest known analog and provenance (EF-24). */
  confidence: ConfidenceReport
  /** Rule, warning and metric explanations (EF-42). */
  explanations: Explanation[]
}

/** Options accepted by the engine entry point. */
export interface EngineOptions {
  /** Seed for deterministic tie-breaking; same seed -> same result. */
  seed?: number
  /** Force specific oxidation states, e.g. { Fe: 6 }. Always evaluated. */
  forcedOxidationStates?: Record<string, number>
  /** Cap on generated candidate structures; undefined = unbounded. */
  candidateLimit?: number
  /** Experimental conditions - temperature, pressure, catalyst, ... (EF-39). */
  conditions?: Partial<ExperimentConditions>
}
