/**
 * Single source of truth for the Element Forge roadmap.
 *
 * - `node scripts/render-roadmap.mjs` regenerates ROADMAP.md
 * - `node scripts/seed-github.mjs` creates GitHub milestones, labels, issues
 *   and adds the issues to the project board.
 *
 * Task IDs (EF-nn) are stable; do not renumber existing entries.
 */

export const milestones = [
  {
    id: 'M0',
    title: 'M0 – Foundation & Tooling',
    description: `Project skeleton, build/test pipeline and team conventions.
Exit criteria: CI is green on main, and the dev server renders the 3D smoke scene locally.`,
    issues: [
      {
        id: 'EF-01',
        title: 'Configure stack baseline (Tailwind v4, Vitest, r3f smoke scene)',
        labels: ['infra', 'testing'],
        body: `**Goal:** Lock the agreed stack: React + TS + Vite, react-three-fiber, Zustand, Zod, Tailwind v4, Vitest.

**Scope**
- Tailwind v4 via the Vite plugin, base theme and dark UI shell
- Vitest with jsdom + testing-library setup file
- Folder skeleton: components, data, engine, scene, store, workers, test
- A minimal r3f canvas (rotating atom) as a stack smoke test

**Acceptance criteria**
- npm run dev renders the canvas without console errors
- npm run build passes (type-check included)
- npm test runs at least one passing smoke test

**Depends on:** none`,
      },
      {
        id: 'EF-02',
        title: 'Add CI pipeline (lint, type-check, tests, build)',
        labels: ['infra', 'testing'],
        body: `**Goal:** Every push and PR is verified automatically.

**Scope**
- GitHub Actions workflow: npm ci, lint, build (tsc + vite), unit tests
- npm cache enabled
- Upload the production build as a workflow artifact
- Branch protection note: CI must pass before merge

**Acceptance criteria**
- Workflow is green on main
- A deliberately failing test blocks the PR
- No secrets required for the base pipeline

**Depends on:** EF-01`,
      },
      {
        id: 'EF-03',
        title: 'Establish repo conventions (editorconfig, commits, templates)',
        labels: ['infra', 'docs'],
        body: `**Goal:** Make contributions predictable before more people join.

**Scope**
- .editorconfig and formatting expectations
- Conventional commit style and branch naming (feat/ef-07-short-name)
- PR template with the engine determinism checklist
- Issue templates (bug, task, research idea)
- CONTRIBUTING.md walkthrough

**Acceptance criteria**
- Templates render correctly on GitHub
- CONTRIBUTING.md covers setup, tests and PR flow

**Depends on:** none`,
      },
    ],
  },

  {
    id: 'M1',
    title: 'M1 – Element Data & Periodic Table UI',
    description: `The research-grade element dataset and the drag-and-drop front door.
Exit criteria: a user can drag any of the 118 elements into a workbench mix with mouse or keyboard, and inspect its properties and provenance.`,
    issues: [
      {
        id: 'EF-04',
        title: 'Define Element schema (Zod) and dataset format',
        labels: ['data', 'engine'],
        body: `**Goal:** One validated type for every element property the engines will use.

**Scope**
- Zod schema: atomicNumber, symbol, name, mass, category, block, group, period
- electronConfig, valenceElectrons, electronegativity, ionizationEnergies[], electronAffinity
- radii (covalent, van der Waals), commonOxidationStates[] (signed, incl. negative)
- phaseAtSTP, meltingPoint, boilingPoint, density, bond energies
- radioactive, synthetic, hazard flags
- provenance: per-field source + confidence ('measured' | 'interpolated' | 'unknown')

**Acceptance criteria**
- Schema exported with inferred TypeScript types
- Invalid fixtures are rejected in tests
- Optional fields documented (null means unknown, never silently zero)

**Depends on:** EF-01`,
      },
      {
        id: 'EF-05',
        title: 'Populate the 118-element dataset with provenance',
        labels: ['data'],
        body: `**Goal:** A complete, honest dataset for all 118 elements.

**Scope**
- Seed from authoritative public sources (e.g. PubChem, NIST, CIAAW)
- Record source + confidence for every numeric field
- Heavy/synthetic elements: interpolate from periodic trends and mark 'interpolated'
- Keep element categories and CPK colors

**Acceptance criteria**
- All 118 elements present, unique atomic numbers and symbols
- Every field is either a value with provenance or an explicit null + confidence
- No hand-waved values without a source or an 'interpolated' label

**Depends on:** EF-04`,
      },
      {
        id: 'EF-06',
        title: 'Dataset validation tests and missing-data report',
        labels: ['data', 'testing'],
        body: `**Goal:** Catch bad data before it reaches the engine.

**Scope**
- Range checks: electronegativity 0..4, radii > 0, mass > 0, oxidation states within plausible limits
- Cross-field checks: group/block/period consistency, lanthanide/actinide placement
- Generated data-quality report: missing fields by element, confidence distribution

**Acceptance criteria**
- Validation runs in CI
- Report is committed under docs/ or generated as a CI artifact
- Adding a malformed element fails the test suite

**Depends on:** EF-05`,
      },
      {
        id: 'EF-07',
        title: 'Build the periodic table grid component',
        labels: ['ui'],
        body: `**Goal:** The full 118-element table as the app's primary input surface.

**Scope**
- 18 groups × 7 periods, lanthanide and actinide rows, group/period labels
- Category colors + legend, CPK-ish element accents
- Tiles show symbol, atomic number and name; hover/focus detail
- Keyboard navigation with roving tabindex
- Responsive from 1280 down to tablet

**Acceptance criteria**
- All 118 elements render once
- Every tile is reachable and announced by keyboard/screen readers
- Layout has no overlap and no horizontal scrolling at 1024px+

**Depends on:** EF-05`,
      },
      {
        id: 'EF-08',
        title: 'Element detail card (properties, oxidation states, hazards)',
        labels: ['ui', 'data'],
        body: `**Goal:** Understand an element before adding it to a mix.

**Scope**
- Panel with mass, category, electronegativity, radii, phase-change points
- Positive and negative oxidation states, highlighted separately
- Hazard badges (toxic, flammable, radioactive, ...)
- Provenance badges: measured / interpolated / unknown, with source tooltip
- "Add to workbench" action

**Acceptance criteria**
- Every displayed number can reveal its confidence and source
- Fully keyboard accessible, no hover-only content

**Depends on:** EF-07`,
      },
      {
        id: 'EF-09',
        title: 'Drag & drop from periodic table to workbench',
        labels: ['ui'],
        body: `**Goal:** Fast, accessible element input.

**Scope**
- Pointer drag (HTML5 DnD or pointer events) from element tile to workbench
- Keyboard equivalent: pick up with Space, move with arrows, drop with Enter, cancel with Escape
- Drop zone highlight and drop-count feedback
- Repeated drops increment the element count
- aria-live announcements for screen readers

**Acceptance criteria**
- Full flow works with keyboard only
- No artificial cap on drops or distinct elements
- Dragging is smooth at 118 tiles (no re-render storm)

**Depends on:** EF-07`,
      },
      {
        id: 'EF-10',
        title: 'Workbench mix editor (counts, remove, clear, summary)',
        labels: ['ui'],
        body: `**Goal:** Shape the input mix precisely.

**Scope**
- Chips per element with count +/-, remove and clear-all
- Summary: total atoms, distinct elements, mass estimate
- Inline validation messages (empty mix, unknown counts)
- State in a Zustand store with tests

**Acceptance criteria**
- All operations keyboard accessible
- Store unit tests cover add/remove/increment/clear
- Mix persists across route changes (in-session)

**Depends on:** EF-09`,
      },
    ],
  },

  {
    id: 'M2',
    title: 'M2 – Chemistry Engine Core',
    description: `The deterministic heart: oxidation states, bonding rules, plausibility and unbounded combination generation in a Web Worker.
Exit criteria: the engine streams reproducible, warned-but-complete results for arbitrary mixes, validated against known compounds.`,
    issues: [
      {
        id: 'EF-11',
        title: 'Define engine contracts and metric types',
        labels: ['engine'],
        body: `**Goal:** Stable interfaces between engine, worker and UI.

**Scope**
- Types: ElementMix, BondGraph, Bond, Metric, Warning, Confidence, CombinationResult, EngineOptions, RunManifest
- Metric record always carries id, value, unit?, confidence, source, notes?
- Pure engine entry point (no DOM, no ambient randomness)

**Acceptance criteria**
- Types are documented with TSDoc
- A test (or lint rule) proves src/engine has no DOM imports
- UI can render metrics generically from the record shape

**Depends on:** EF-04`,
      },
      {
        id: 'EF-12',
        title: 'Oxidation-state assignment engine (including negative states)',
        labels: ['engine'],
        body: `**Goal:** Assign plausible oxidation states to every atom in a mix.

**Scope**
- Use known states per element, prefer the most common
- Attempt charge balance across the mix; keep the best deterministic assignment
- Allow states outside the known set, but mark them 'exotic' + warning
- Deterministic tie-breaking (no Math.random)

**Acceptance criteria**
- H2O → H +1, O -2; NaCl → Na +1, Cl -1
- Forcing F into +3 computes a result and raises a warning
- Charge conservation is checked and reported
- Same input + seed → identical assignment

**Depends on:** EF-05, EF-11`,
      },
      {
        id: 'EF-13',
        title: 'Bond classification and bond-order estimation',
        labels: ['engine'],
        body: `**Goal:** Decide what kind of bonds a combination forms.

**Scope**
- Ionic vs covalent vs polar covalent vs metallic vs dative from electronegativity difference and element categories
- Bond order estimate (1-3) from valence and charge balance
- Bond energy: dataset lookup, otherwise periodic-trend fallback (marked interpolated)

**Acceptance criteria**
- NaCl → ionic, H2O → polar covalent, Fe + C → metallic
- Bond energy fallback never returns zero silently
- Golden tests cover the three main classes

**Depends on:** EF-12`,
      },
      {
        id: 'EF-14',
        title: 'Plausibility scoring and rule-violation engine',
        labels: ['engine'],
        body: `**Goal:** Say how reasonable a combination is, and exactly why not.

**Scope**
- Rules: octet/valence checks, noble-gas bonding, charge imbalance, electronegativity inversion (negative bonding), extreme coordination
- Each violation: stable code, severity (info | warning | critical), human-readable message, involved atoms
- Plausibility score 0..1 from weighted violations

**Acceptance criteria**
- Every violation has code + message + severity
- There is no rejection path: violations only annotate results
- Unit tests per rule code

**Depends on:** EF-13`,
      },
      {
        id: 'EF-15',
        title: 'Unbounded combination generator (lazy, seeded, filterable)',
        labels: ['engine'],
        body: `**Goal:** Generate combinations for arbitrary mixes without hard caps.

**Scope**
- Multiset enumeration + bond-graph permutations
- Lazy batch iterator with configurable batch size
- Seeded PRNG for sampling mode (mulberry32/xoshiro)
- Filters (stable only, exclude radioactive, max atoms, ...) applied after generation
- Cancellation support; bounded memory by design

**Acceptance criteria**
- Same seed → same sequence (unit test)
- Memory stays bounded on a 10-element mix (benchmark test)
- Cancellation stops work promptly
- No hidden cap on elements per mix or bonds per atom

**Depends on:** EF-11`,
      },
      {
        id: 'EF-16',
        title: 'Web Worker streaming protocol and client',
        labels: ['engine', 'infra'],
        body: `**Goal:** Move the engine off the main thread.

**Scope**
- Typed messages: run, batch, progress, warning, done, error, cancel
- Client wrapper: async iterator + cancellation token
- Progress estimate (done / estimated total) with honest "unknown" when sampling
- Error serialization across the worker boundary

**Acceptance criteria**
- UI can cancel mid-run without leaking the worker
- Integration test with a fake worker
- Worker is lazy-loaded so the initial bundle stays small

**Depends on:** EF-15`,
      },
      {
        id: 'EF-17',
        title: 'Golden tests against known compounds',
        labels: ['testing', 'engine'],
        body: `**Goal:** Keep the heuristics honest with a regression corpus.

**Scope**
- Cases: H2O, NaCl, CH4, CO2, NH3, Fe-C alloy
- Assert classification and direction (ionic, exothermic, solid at STP), not exact numbers
- Snapshot the full metric set per case for regression review

**Acceptance criteria**
- Suite runs in CI
- Failure output names the rule that regressed
- Adding a new golden case is documented in CONTRIBUTING

**Depends on:** EF-14`,
      },
    ],
  },

  {
    id: 'M3',
    title: 'M3 – Output Metrics Engine',
    description: `The full metric catalogue: thermodynamics, structure, material class, electronic properties, reactivity, hazards, confidence and ranking.
Exit criteria: every result exposes a complete metric set with provenance, and the unknown bucket is a first-class outcome.`,
    issues: [
      {
        id: 'EF-18',
        title: 'Thermodynamic metrics module (ΔH, ΔG, ΔS, energy, heat)',
        labels: ['engine'],
        body: `**Goal:** The energy story of a combination.

**Scope**
- Formation enthalpy, Gibbs free energy, entropy change
- Bond-energy sum, lattice energy (ionic solids), activation-energy estimate
- Estimated phase-change temperatures, heat of reaction
- Units: kJ/mol, J/(mol·K) with explicit unit strings

**Acceptance criteria**
- H2O formation is exothermic; a known endothermic case is flagged
- Every value carries confidence + source
- Exported as a grouped metric section for the UI

**Depends on:** EF-13`,
      },
      {
        id: 'EF-19',
        title: 'Structural and geometric metrics module',
        labels: ['engine'],
        body: `**Goal:** Describe the shape a combination would take.

**Scope**
- Coordination number and geometry name (linear, trigonal, tetrahedral, octahedral, ...)
- Estimated bond lengths and angles
- Dimensionality (0D molecule, 1D chain, 2D sheet, 3D network)
- Lattice guess (FCC/BCC/HCP, rock-salt, perovskite, ...) and symmetry estimate

**Acceptance criteria**
- CH4 → tetrahedral, CO2 → linear, NaCl → rock-salt lattice
- Geometry names come from a closed enum
- Values are deterministic for the same assignment

**Depends on:** EF-12, EF-13`,
      },
      {
        id: 'EF-20',
        title: 'Material classification module (metal, salt, ceramic, ...)',
        labels: ['engine'],
        body: `**Goal:** Answer "what kind of material is this?" including phase.

**Scope**
- Classes: metal, alloy, intermetallic, salt, acid, base, ceramic, polymer, glass-former, semiconductor, insulator, inert gas, unknown
- Phase at the user conditions (gas / liquid / solid / plasma)
- Density and hardness estimates

**Acceptance criteria**
- Fe → metal, NaCl → salt, SiO2 → ceramic-like
- Class comes with confidence and the rules that fired
- Unknown is returned when no class matches, with the nearest analog

**Depends on:** EF-18`,
      },
      {
        id: 'EF-21',
        title: 'Electronic, magnetic and optical estimates',
        labels: ['engine'],
        body: `**Goal:** The "invisible" properties researchers care about.

**Scope**
- Conductivity class (conductor / semiconductor / insulator)
- Magnetism (ferro / para / dia / antiferro estimate)
- Estimated color/absorption, transparency, refractive index
- Fluorescence hint, piezoelectric hint

**Acceptance criteria**
- Cu → conductor, NaCl → insulator, noble gases → diamagnetic
- Outputs are deterministic and labelled as estimates
- Color is given as both a name and a hex hint for the 3D scene

**Depends on:** EF-20`,
      },
      {
        id: 'EF-22',
        title: 'Reactivity, acidity/basicity, catalysis and corrosion',
        labels: ['engine'],
        body: `**Goal:** How the combination would behave chemically.

**Scope**
- Reactivity index, oxidizing vs reducing strength
- Lewis and Brønsted hints (acid / base / amphoteric)
- Catalytic potential, corrosion resistance
- Incompatibility hints (e.g. alkali metal + water)

**Acceptance criteria**
- Alkali metal + water is high reactivity with an incompatibility flag
- Noble gases are inert
- Each hint has a source rule and confidence

**Depends on:** EF-20`,
      },
      {
        id: 'EF-23',
        title: 'Safety and hazard flags module',
        labels: ['engine', 'research'],
        body: `**Goal:** Surface risk information without blocking exploration.

**Scope**
- Toxicity, flammability, explosion risk, radioactivity, storage concern
- Severity levels and short sources
- Link to the app disclaimer; never presented as safety advice

**Acceptance criteria**
- Flags are non-blocking and always accompanied by the disclaimer
- Severity is consistent with the element dataset hazard fields
- Flags are exported with the run

**Depends on:** EF-08, EF-20`,
      },
      {
        id: 'EF-24',
        title: 'Confidence model and unknown-combination fallback',
        labels: ['engine'],
        body: `**Goal:** Be honest about uncertainty instead of guessing silently.

**Scope**
- Aggregate confidence from metrics (weakest link + coverage)
- "Unknown" classification with the nearest known analog (property-space distance)
- Provenance list for the whole result (dataset versions, rules fired, interpolation)

**Acceptance criteria**
- An unknown result never crashes and always explains why
- Nearest analog shows which properties were closest
- Confidence is stable across runs

**Depends on:** EF-18, EF-20`,
      },
      {
        id: 'EF-25',
        title: 'Result ranking, dedupe and top-N selection',
        labels: ['engine'],
        body: `**Goal:** Turn a stream of combinations into a useful shortlist.

**Scope**
- Score by plausibility, stability and "interest" (novelty)
- Dedupe isomorphic structures (canonical form of the bond graph)
- Top-N selection with stable, seed-deterministic ordering
- Explain why a result is ranked high

**Acceptance criteria**
- Ranking is reproducible for a seed
- Duplicate isomers collapse to one entry
- The 3D carousel consumes the top-N directly

**Depends on:** EF-14, EF-24`,
      },
    ],
  },

  {
    id: 'M3B',
    title: 'M3B – Reality & Feasibility Layer',
    description: `Checks a virtual result against the real world: element abundance on Earth, required conditions, resources, cost, circumstance triggers and a weighted success/failure visualization.
Exit criteria: every result gets a reality verdict with reasons, and the app can show "works in silico, fails in practice".`,
    issues: [
      {
        id: 'EF-63',
        title: 'Earth-abundance, natural occurrence and isotope availability data',
        labels: ['data'],
        body: `**Goal:** Distinguish elements that are common on Earth from those that exist only in reactors or accelerators.

**Scope**
- Populate crust / ocean / atmosphere abundance (ppm) with source + confidence
- Natural-occurrence and synthetic flags; isotope availability summary (extend the schema if needed)
- Commodity availability hint (USGS-style, optional and clearly dated)
- Data-quality report: rarest and most abundant elements

**Acceptance criteria**
- Every element has an abundance value or an explicit null with a confidence
- Synthetic elements have zero natural abundance
- Tests cover known values (O, Si, Au) within tolerance

**Depends on:** EF-05`,
      },
      {
        id: 'EF-64',
        title: 'Reality-check metrics: natural occurrence, synthesis feasibility, conditions',
        labels: ['engine'],
        body: `**Goal:** For each combination, estimate whether it could exist in nature or be made, and what it would take.

**Scope**
- Natural-occurrence likelihood from element abundance and known-compound heuristics
- Synthesis-feasibility score (0..1): availability, activation energy, required T/P, catalyst
- Required conditions: temperature, pressure, atmosphere, energy input
- Resource and cost estimate (abundance-weighted)
- Weighted factors: scarcity, energy, condition severity
- Verdict: naturally occurring / lab-synthesizable / extreme conditions only / theoretical

**Acceptance criteria**
- H2O and NaCl are naturally occurring; an exotic heavy-element mix is theoretical
- Every verdict carries reasons, weights and confidence
- Deterministic for the same manifest

**Depends on:** EF-18, EF-24, EF-63`,
      },
      {
        id: 'EF-65',
        title: 'Reaction circumstance triggers (water, air, acid, heat, ...)',
        labels: ['engine'],
        body: `**Goal:** State when and under which circumstances a combination reacts.

**Scope**
- Triggers: water, air/oxygen, moisture, acid, base, heat, light, pressure, catalyst, inert atmosphere, electric current
- Kinetic notes: spontaneous vs needs activation
- Flammable / explosive range hints
- Severity and the rule that produced each trigger

**Acceptance criteria**
- Alkali metal + water triggers; noble gases have no trigger
- Each trigger has severity, confidence and an explanation
- Framed as information, never as instructions (disclaimer linked)

**Depends on:** EF-22, EF-23`,
      },
      {
        id: 'EF-66',
        title: 'Weighted success/failure visualization (where it falls)',
        labels: ['3d', 'ui'],
        body: `**Goal:** Show where a combination succeeds or falls, weighted by what limits it.

**Scope**
- Radial / stacked gauges per factor: energy, resources, conditions, stability, safety
- Highlight the limiting factor ("falls here")
- High/low combination heatmap (elements x outcome)
- Animation: factors fill, the limiting one collapses with an explanation

**Acceptance criteria**
- Works for any number of factors
- Color-blind-safe and with a text alternative
- Values come from engine metrics, nothing hard-coded

**Depends on:** EF-29, EF-31`,
      },
      {
        id: 'EF-67',
        title: 'Virtual-vs-reality verdict panel',
        labels: ['ui', 'engine'],
        body: `**Goal:** Reconcile "succeeds in silico" with "fails in practice".

**Scope**
- Compare the chemistry verdict with the reality-check verdict (EF-64)
- Reasons: resource scarcity, extreme conditions, cost, natural occurrence
- Narrative, e.g. "Virtual: stable and exothermic. Reality: needs 3000 K and 10 GPa; the element is ~1 ppm in the crust."
- Include the verdict in exports and reports

**Acceptance criteria**
- Every mismatch lists at least one concrete reason
- No mismatch without explanation
- Included in the JSON export

**Depends on:** EF-42, EF-64`,
      },
    ],
  },

  {
    id: 'M4',
    title: 'M4 – 3D Visualization',
    description: `Interactive 3D atoms, bonds, lattices and formation animations with performance guards and a 2D fallback.
Exit criteria: the top-N results render as animated 3D scenes at 60fps on a mid-range machine, with a working non-WebGL fallback.`,
    issues: [
      {
        id: 'EF-26',
        title: 'Instanced atom and bond renderer',
        labels: ['3d'],
        body: `**Goal:** Fast, readable 3D structures.

**Scope**
- Atoms: instanced spheres, CPK colors, radius scaling, outline/silhouette
- Bonds: instanced cylinders, thickness by bond order, dashed style for dative/weak
- Color-blind-safe palette option
- Legend

**Acceptance criteria**
- 1000 atoms render at 60fps on mid hardware (measured)
- Colors match the periodic table legend
- No per-atom React component (instancing only)

**Depends on:** EF-19`,
      },
      {
        id: 'EF-27',
        title: 'Force-directed 3D molecular layout',
        labels: ['3d'],
        body: `**Goal:** Pleasant, stable geometry for arbitrary bond graphs.

**Scope**
- Spring/repulsion simulation with deterministic seed
- Convergence cap, cooling schedule, collision radius
- Reuse for 2D projection later

**Acceptance criteria**
- H2O and CH4 look chemically sensible
- Same seed → same coordinates
- Layout of 100 atoms completes under a second

**Depends on:** EF-26`,
      },
      {
        id: 'EF-28',
        title: 'Metal and alloy lattice renderer',
        labels: ['3d'],
        body: `**Goal:** Show metals as lattices, not molecules.

**Scope**
- FCC, BCC, HCP unit cells (plus rock-salt type for salts)
- Instanced atoms with a subtle emissive sheen
- Camera presets and a cell-boundary wireframe toggle

**Acceptance criteria**
- Fe (BCC), Cu (FCC), Mg (HCP) are visually distinct
- Lattice choice comes from the engine metric, not hard-coded per element

**Depends on:** EF-26, EF-19`,
      },
      {
        id: 'EF-29',
        title: 'Formation animation (fly-in, bonds, exo/endo energy)',
        labels: ['3d'],
        body: `**Goal:** Make generation understandable as a process.

**Scope**
- Atoms fly in from the workbench, bonds form sequentially
- Exothermic: warm glow + particle burst; endothermic: cool absorption
- Timeline scrubber, play/pause, replay
- Reduced-motion alternative (static final state + fade)

**Acceptance criteria**
- Respects prefers-reduced-motion
- Animation is synchronized with the metric panel
- Replay is deterministic

**Depends on:** EF-27`,
      },
      {
        id: 'EF-30',
        title: 'In-scene metric labels and tooltips',
        labels: ['3d', 'ui'],
        body: `**Goal:** See the numbers on the atoms themselves.

**Scope**
- Billboarded labels for oxidation state and partial charge
- Hover/click tooltips with metric details and confidence
- Toggle per label group; declutter at low zoom

**Acceptance criteria**
- Labels never hide the structure at default zoom
- An accessible DOM list mirrors the labels
- Tooltips show confidence + source

**Depends on:** EF-26`,
      },
      {
        id: 'EF-31',
        title: 'Multi-result carousel for top-N scenes',
        labels: ['3d', 'ui'],
        body: `**Goal:** Browse several outputs without leaving 3D.

**Scope**
- Mini scenes for the ranked top-N, click to expand
- Keyboard navigation, lazy mounting (only visible scenes)
- Shared camera option in compare mode

**Acceptance criteria**
- Only visible scenes are mounted (verified by render count)
- Switching is instant after first mount
- Works with result ranking from EF-25

**Depends on:** EF-25, EF-32`,
      },
      {
        id: 'EF-32',
        title: 'Performance guards (LOD, caps, frame budget)',
        labels: ['3d', 'testing'],
        body: `**Goal:** Never freeze on extreme inputs.

**Scope**
- LOD spheres, instancing caps, auto-quality based on measured FPS
- Dev-only FPS/stat monitor
- Benchmark script and documented budgets

**Acceptance criteria**
- A 118-element mix stays responsive (no frame > 250ms)
- Quality degrades gracefully instead of stuttering
- Budgets documented in docs/ARCHITECTURE.md

**Depends on:** EF-26`,
      },
      {
        id: 'EF-33',
        title: '2D SVG molecule fallback view',
        labels: ['3d', 'ui'],
        body: `**Goal:** The app remains useful without WebGL.

**Scope**
- Render the bond graph as an SVG with element symbols, charges and bond orders
- Used when WebGL is unavailable or reduced motion is requested
- Downloadable SVG

**Acceptance criteria**
- Works with WebGL disabled
- Shows the same data as the 3D scene
- No dependency on three.js

**Depends on:** EF-19`,
      },
    ],
  },

  {
    id: 'M5',
    title: 'M5 – Negative & Exotic Bonding Diff Mode',
    description: `Allow unusual (negative / exotic) bonding inputs, warn clearly, and explain what changed with a before/after animation.
Exit criteria: any exotic input produces an output, a warning, and a diff narrative showing why the metrics changed.`,
    issues: [
      {
        id: 'EF-34',
        title: 'Signed electron-shift bond model',
        labels: ['engine'],
        body: `**Goal:** Model "negative bonding" explicitly instead of hand-waving it.

**Scope**
- Each bond stores a signed electronShift (toward either atom)
- Accumulate partial charges per atom
- Validate against known oxidation-state ranges; mark exotic states explicitly
- Charge conservation check

**Acceptance criteria**
- Negative oxidation states (H-, O2-, F-) are representable
- Forcing a positive halide computes with an 'exotic' flag
- Unit tests cover charge conservation

**Depends on:** EF-12, EF-13`,
      },
      {
        id: 'EF-35',
        title: 'Warning system (inline badges, 3D rings, severity panel)',
        labels: ['engine', 'ui', '3d'],
        body: `**Goal:** Make unusual results impossible to miss, without blocking them.

**Scope**
- Warning model: code, severity, message, atoms involved, explanation key
- Inline badges in the workbench and metrics panel
- Yellow ring/halo around affected atoms in 3D
- Grouped, deduped warning list with filters

**Acceptance criteria**
- Exotic states always render, always warned
- Warnings are grouped and sorted by severity
- Screen-reader announcement for new critical warnings

**Depends on:** EF-14, EF-34`,
      },
      {
        id: 'EF-36',
        title: 'Baseline-vs-modified dual-run diff engine',
        labels: ['engine'],
        body: `**Goal:** Isolate exactly what a change caused.

**Scope**
- Run the same manifest before and after a user change (e.g. adding a negative-bonding element)
- Diff object: metric deltas, added/removed bonds, changed oxidation states, new warnings
- Deterministic: identical manifests produce an empty diff

**Acceptance criteria**
- Same input twice → empty diff (test)
- Diff only reports changes caused by the modified input
- Deltas keep units and confidence

**Depends on:** EF-11, EF-24`,
      },
      {
        id: 'EF-37',
        title: 'Before/after diff animation and "what changed & why" panel',
        labels: ['3d', 'ui', 'engine'],
        body: `**Goal:** Users understand the consequence of exotic bonding, not just that it happened.

**Scope**
- Synchronized side-by-side animation: charge arrows, bond stretch/compress, energy glow shift
- Highlight changed atoms/bonds
- Narrative panel generated from fired rules: "N gained 2 electrons → oxidation state -3 → +5 → bond order 1 → 2"
- Text alternative for screen readers

**Acceptance criteria**
- Every reported change has a plain-language explanation
- Color and text both encode increase/decrease
- Animation can be paused and stepped

**Depends on:** EF-29, EF-35, EF-36`,
      },
      {
        id: 'EF-38',
        title: 'Always-produce-output guarantee and fuzz tests',
        labels: ['testing', 'engine'],
        body: `**Goal:** The app never refuses a combination the user asked for.

**Scope**
- Property tests over random mixes (including exotic configurations)
- Engine returns at least one annotated result or a typed, explainable diagnostic
- Invalid inputs (e.g. count < 0) surface as UI errors, not exceptions

**Acceptance criteria**
- Fuzz suite runs in CI
- No uncaught exception for in-range inputs
- Every empty result carries an explanation

**Depends on:** EF-14, EF-35`,
      },
    ],
  },

  {
    id: 'M6',
    title: 'M6 – Experiment Runner & Explanation',
    description: `Treat a combination as a configurable experiment: conditions, progress, comparison, narrative and export.
Exit criteria: a researcher can configure, run, compare, understand and export a reproducible experiment.`,
    issues: [
      {
        id: 'EF-39',
        title: 'Experiment configuration (T, P, catalyst, duration, presets)',
        labels: ['ui', 'engine'],
        body: `**Goal:** Conditions are part of the experiment, not hidden constants.

**Scope**
- Temperature, pressure, catalyst, duration inputs with units
- Presets: STP, high temperature, aqueous, inert atmosphere
- Conditions flow into every metric and into the run manifest

**Acceptance criteria**
- Presets produce consistent phase/energy changes
- Conditions are exported and restored with the run
- Invalid ranges are rejected with a clear message

**Depends on:** EF-18, EF-20`,
      },
      {
        id: 'EF-40',
        title: 'Heuristic reaction-progress animation',
        labels: ['3d', 'engine'],
        body: `**Goal:** Show the journey reactants → products.

**Scope**
- Energy curve with activation barrier; timeline tied to activation estimate
- States: reactants, transition, products, with metric readouts per stage
- Scrubber + play/pause; reduced-motion alternative

**Acceptance criteria**
- H2 + O2 example is exothermic with a visible barrier
- An endothermic example is clearly different
- Stage metrics match the final result

**Depends on:** EF-29, EF-39`,
      },
      {
        id: 'EF-41',
        title: 'Compare mode (side-by-side scenes and metric table)',
        labels: ['ui', '3d'],
        body: `**Goal:** Compare 2-4 results directly.

**Scope**
- Pin results into a comparison tray
- Side-by-side 3D scenes with optional synchronized camera
- Metric table with per-row deltas
- Remove/reorder pins

**Acceptance criteria**
- Compare works with 2-4 results
- Table highlights best/worst per metric
- Keyboard operable

**Depends on:** EF-31`,
      },
      {
        id: 'EF-42',
        title: 'Explanation engine (rules to plain-language narrative)',
        labels: ['engine'],
        body: `**Goal:** Turn rule codes into sentences researchers can trust.

**Scope**
- Templates per rule/warning code with filled values
- Grouped by category (bonding, thermodynamics, safety, ...)
- Used by warnings, diff mode and the experiment report
- Deterministic ordering

**Acceptance criteria**
- Every warning/diff has an explanation (test enforces no empty strings)
- Templates are unit-tested with representative values
- No fabricated certainty: hedged language for speculative results

**Depends on:** EF-14, EF-35`,
      },
      {
        id: 'EF-43',
        title: 'Run export (JSON/CSV/PNG) and shareable permalink',
        labels: ['ui', 'infra'],
        body: `**Goal:** Reproducibility and sharing for research users.

**Scope**
- JSON: manifest + full metrics + warnings
- CSV: flat metric table
- PNG: scene screenshot
- Permalink: compressed manifest in the URL hash; import restores the run

**Acceptance criteria**
- Export → import round-trips to the same manifest and runId
- Permalink reproduces the identical result set (seed included)
- Export includes dataset + engine versions

**Depends on:** EF-16, EF-39`,
      },
      {
        id: 'EF-44',
        title: 'Session history log',
        labels: ['ui'],
        body: `**Goal:** Don't lose interesting runs.

**Scope**
- History of runs with timestamp, summary and thumbnail
- Reload a run into the workbench
- Persist in localStorage with eviction; clear-all; export all

**Acceptance criteria**
- Restore is exact (same manifest)
- Eviction is bounded and documented
- History survives reload

**Depends on:** EF-43`,
      },
    ],
  },

  {
    id: 'M7',
    title: 'M7 – Research Features & Accessibility',
    description: `The features that make it usable at scale: result browsing, collections, reports, citation, accessibility, responsiveness and performance tuning.
Exit criteria: WCAG-AA pass on main flows, docs site live, benchmark report committed.`,
    issues: [
      {
        id: 'EF-45',
        title: 'Result browser (search, filter, sort, virtualized)',
        labels: ['ui'],
        body: `**Goal:** Navigate thousands of generated results.

**Scope**
- Virtualized list with summary cards
- Search by element/name, filters (class, confidence, hazards), sort (rank, energy, mass)
- Result counts and empty states
- Keyboard navigation

**Acceptance criteria**
- 10k results scroll smoothly
- Filters compose and reset cleanly
- Selecting a result drives the 3D scene

**Depends on:** EF-25`,
      },
      {
        id: 'EF-46',
        title: 'Collections: save, load, import, export',
        labels: ['ui'],
        body: `**Goal:** Organize research over time.

**Scope**
- Named collections of mixes/results
- Local-first storage, versioned JSON schema
- Import/export files for sharing and backup

**Acceptance criteria**
- CRUD works offline
- Schema is versioned and validated on import
- Round-trip import/export preserves data

**Depends on:** EF-44`,
      },
      {
        id: 'EF-47',
        title: 'Report generator (Markdown/PDF)',
        labels: ['ui', 'docs'],
        body: `**Goal:** Take results out of the app.

**Scope**
- Markdown report: manifest, top results, metric tables, warnings, explanations
- Print-to-PDF stylesheet
- Optional scene screenshots
- Method + limitations + disclaimer sections

**Acceptance criteria**
- Report contains provenance and the disclaimer
- Values match the app exactly (no reformatting drift)
- Works with a 50-result run

**Depends on:** EF-42, EF-43`,
      },
      {
        id: 'EF-48',
        title: 'CITATION.cff and Zenodo DOI release workflow',
        labels: ['docs', 'infra'],
        body: `**Goal:** Make releases citable.

**Scope**
- Finalize CITATION.cff (owner name/ORCID)
- Zenodo integration for tagged releases
- Citation section in README + docs
- DOI badge placeholder until first release

**Acceptance criteria**
- A tagged release can be deposited and returns a DOI
- DOI is referenced in release notes and README
- CITATION.cff validates

**Depends on:** none`,
      },
      {
        id: 'EF-49',
        title: 'Accessibility pass (keyboard, ARIA, contrast, reduced motion)',
        labels: ['ui', 'testing'],
        body: `**Goal:** Usable by everyone, including keyboard-only and screen-reader users.

**Scope
- Complete keyboard flows: table → workbench → generate → browse results → export
- ARIA landmarks, live regions, focus management and visible focus
- WCAG AA contrast; no color-only meaning
- prefers-reduced-motion everywhere
- Metric tables readable by screen readers

**Acceptance criteria**
- axe-core clean on the main views
- Documented manual keyboard walkthrough
- Color-blind simulation check for the palette

**Depends on:** EF-31, EF-45`,
      },
      {
        id: 'EF-50',
        title: 'Responsive layout (desktop, tablet, mobile)',
        labels: ['ui'],
        body: `**Goal:** Usable beyond a large desktop.

**Scope
- Desktop-first multi-panel layout
- Tablet: collapsible panels
- Mobile: simplified read-only or single-panel flow with a clear notice
- Touch drag support

**Acceptance criteria**
- Tested at 1280/768/390 widths
- No horizontal scroll except data tables
- Touch drag works on the periodic table

**Depends on:** EF-45`,
      },
      {
        id: 'EF-51',
        title: 'Performance benchmarks and worker tuning',
        labels: ['testing', 'engine'],
        body: `**Goal:** Know the limits and tune them.

**Scope
- Benchmarks: combinations/second, batch size impact, memory, render FPS
- Documented budgets and the hardware used
- Soft regression thresholds in CI
- Tune batch size and sampling defaults from the results

**Acceptance criteria**
- Benchmark report committed
- Regressions are visible in CI output
- Defaults are justified in the report

**Depends on:** EF-16, EF-32`,
      },
      {
        id: 'EF-52',
        title: 'Documentation site (usage, methodology, limitations)',
        labels: ['docs'],
        body: `**Goal:** Researchers can understand and trust the tool.

**Scope
- GitHub Pages docs: quick start, walkthrough, metric glossary
- Interpretation guide (confidence, unknown bucket)
- Methodology summary linking docs/METHODOLOGY.md
- Limitations, FAQ, disclaimer, citation

**Acceptance criteria**
- Deployed automatically on main
- Every metric in the app is documented
- Docs updated in the release checklist

**Depends on:** EF-48`,
      },
    ],
  },

  {
    id: 'M8',
    title: 'M8 – v1.0 Non-Commercial Release',
    description: `Public, citable, tested 1.0 for research and education use under the non-commercial license.
Exit criteria: v1.0.0 tagged, demo live on GitHub Pages, DOI archived, feedback channel open.`,
    issues: [
      {
        id: 'EF-53',
        title: 'Finalize license, owner attribution and name policy',
        labels: ['docs', 'infra'],
        body: `**Goal:** Legal clarity for a non-commercial release with a future commercial path.

**Scope
- PolyForm Noncommercial 1.0.0 with the correct owner notice
- Trademark/name usage note
- Commercial licensing contact note in README
- Review that dependencies' licenses are compatible

**Acceptance criteria**
- LICENSE has the real copyright holder
- README license section is accurate
- Dependency license audit documented

**Depends on:** none`,
      },
      {
        id: 'EF-54',
        title: 'Safety, ethics and accuracy disclaimers',
        labels: ['docs', 'ui'],
        body: `**Goal:** No one mistakes models for lab instructions.

**Scope
- In-app footer notice + first-run dismissible notice
- Disclaimer in exports, reports and docs
- Explicit "not synthesis instructions" and hazard-flag caveat

**Acceptance criteria**
- Disclaimer visible in app and in every exported artifact
- Wording reviewed for clarity
- Linked from hazard flags

**Depends on:** EF-23`,
      },
      {
        id: 'EF-55',
        title: 'Playwright end-to-end suite and regression corpus',
        labels: ['testing'],
        body: `**Goal:** Protect the full research flow.

**Scope
- Scenarios: drag element, generate, inspect metrics, toggle exotic mode, compare, export
- Deterministic snapshots for engine output (seeded)
- Run in CI with a headless browser

**Acceptance criteria**
- E2E suite green in CI
- Snapshot changes are reviewed, not auto-accepted
- Flaky tests are fixed or quarantined with an issue

**Depends on:** EF-41, EF-43, EF-49`,
      },
      {
        id: 'EF-56',
        title: 'Deploy demo to GitHub Pages',
        labels: ['infra'],
        body: `**Goal:** A public, zero-cost demo.

**Scope
- Static build with the correct base path
- Pages deployment workflow
- App + docs site links
- Basic caching headers and 404 fallback if needed

**Acceptance criteria**
- Public URL loads the app and docs
- Deep links work (hash routing or 404 fallback)
- Deployment is repeatable from main

**Depends on:** EF-02, EF-52`,
      },
      {
        id: 'EF-57',
        title: 'Release v1.0.0 (tag, notes, feedback template)',
        labels: ['docs', 'infra'],
        body: `**Goal:** Ship it.

**Scope
- Version bump and changelog
- GitHub release with highlights, known limitations and DOI
- Researcher feedback issue template
- Announcement post (repo discussions / research channels)

**Acceptance criteria**
- Tag v1.0.0 exists and is archived on Zenodo
- Demo link is live in the release notes
- Feedback template is available

**Depends on:** EF-53, EF-54, EF-55, EF-56`,
      },
    ],
  },

  {
    id: 'M9',
    title: 'M9 – Post-1.0 Commercial Path (future)',
    description: `Deferred work for turning Element Forge into a commercial product for researchers. Not part of the non-commercial release.
Exit criteria: a validated commercial offering built on the open core.`,
    issues: [
      {
        id: 'EF-58',
        title: 'Licensing and commercial model review',
        labels: ['research', 'docs'],
        body: `**Goal:** A legally sound transition from the non-commercial release.

**Scope
- Legal review of dual licensing (PolyForm NC + commercial)
- Pricing model and terms of service sketch
- Privacy/GDPR considerations for accounts and saved data

**Acceptance criteria**
- Written decision on the licensing model
- Terms and privacy drafts reviewed by counsel

**Depends on:** EF-57`,
      },
      {
        id: 'EF-59',
        title: 'Backend compute service (xTB / RDKit / Open Babel)',
        labels: ['engine', 'infra'],
        body: `**Goal:** Real quantum-chemistry numbers alongside the heuristics.

**Scope
- Job API for structure optimization and property calculation
- Queue, rate limits, result cache keyed by manifest
- Provenance: computed metrics keep their tool + version

**Acceptance criteria**
- Heuristic vs computed values shown side by side
- Same manifest returns cached identical results
- Cost per job measured and documented

**Depends on:** EF-58`,
      },
      {
        id: 'EF-60',
        title: 'Accounts, cloud workspaces and sharing',
        labels: ['infra'],
        body: `**Goal:** Persistent research work across machines and teams.

**Scope
- Auth, saved runs, collections, shared workspaces
- Import from local storage
- Permissions for teams

**Acceptance criteria**
- Local data can be migrated to an account
- Sharing is permission-aware
- Delete/export of all user data works

**Depends on:** EF-59`,
      },
      {
        id: 'EF-61',
        title: 'Billing and paid tiers',
        labels: ['infra'],
        body: `**Goal:** Sustainable funding.

**Scope
- Free research tier + paid compute/team tiers
- Usage metering for backend compute
- Billing provider integration and invoices

**Acceptance criteria**
- Metering matches actual usage
- Tier limits are enforced server-side
- Downgrade/refund paths are defined

**Depends on:** EF-60`,
      },
      {
        id: 'EF-62',
        title: 'Research-partner validation program',
        labels: ['research'],
        body: `**Goal:** Earn trust from real researchers before charging.

**Scope
- Partner with universities/labs for feedback rounds
- Validate metric usefulness and failure modes
- Publish a methodology paper or preprint
- Turn findings into prioritized issues

**Acceptance criteria**
- At least three partner reviews documented
- Findings summarized and triaged
- Public write-up of limitations

**Depends on:** EF-57`,
      },
    ],
  },
]
