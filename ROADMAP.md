# Roadmap

> Generated from `scripts/roadmap.mjs`. Edit the data there, then run `node scripts/render-roadmap.mjs`.

**11 milestones · 67 tasks.** Each task is a GitHub issue assigned to its milestone and tracked on the project board.

| Milestone | Focus | Tasks |
| --- | --- | --- |
| M0 | Foundation & Tooling | 3 |
| M1 | Element Data & Periodic Table UI | 7 |
| M2 | Chemistry Engine Core | 7 |
| M3 | Output Metrics Engine | 8 |
| M3B | Reality & Feasibility Layer | 5 |
| M4 | 3D Visualization | 8 |
| M5 | Negative & Exotic Bonding Diff Mode | 5 |
| M6 | Experiment Runner & Explanation | 6 |
| M7 | Research Features & Accessibility | 8 |
| M8 | v1.0 Non-Commercial Release | 5 |
| M9 | Post-1.0 Commercial Path (future) | 5 |

## M0 – Foundation & Tooling

Project skeleton, build/test pipeline and team conventions.

Exit criteria: CI is green on main, and the dev server renders the 3D smoke scene locally.

- [ ] **EF-01** – Configure stack baseline (Tailwind v4, Vitest, r3f smoke scene) · `infra` `testing`
- [ ] **EF-02** – Add CI pipeline (lint, type-check, tests, build) · `infra` `testing`
- [ ] **EF-03** – Establish repo conventions (editorconfig, commits, templates) · `infra` `docs`

## M1 – Element Data & Periodic Table UI

The research-grade element dataset and the drag-and-drop front door.

Exit criteria: a user can drag any of the 118 elements into a workbench mix with mouse or keyboard, and inspect its properties and provenance.

- [ ] **EF-04** – Define Element schema (Zod) and dataset format · `data` `engine`
- [ ] **EF-05** – Populate the 118-element dataset with provenance · `data`
- [ ] **EF-06** – Dataset validation tests and missing-data report · `data` `testing`
- [ ] **EF-07** – Build the periodic table grid component · `ui`
- [ ] **EF-08** – Element detail card (properties, oxidation states, hazards) · `ui` `data`
- [ ] **EF-09** – Drag & drop from periodic table to workbench · `ui`
- [ ] **EF-10** – Workbench mix editor (counts, remove, clear, summary) · `ui`

## M2 – Chemistry Engine Core

The deterministic heart: oxidation states, bonding rules, plausibility and unbounded combination generation in a Web Worker.

Exit criteria: the engine streams reproducible, warned-but-complete results for arbitrary mixes, validated against known compounds.

- [ ] **EF-11** – Define engine contracts and metric types · `engine`
- [ ] **EF-12** – Oxidation-state assignment engine (including negative states) · `engine`
- [ ] **EF-13** – Bond classification and bond-order estimation · `engine`
- [ ] **EF-14** – Plausibility scoring and rule-violation engine · `engine`
- [ ] **EF-15** – Unbounded combination generator (lazy, seeded, filterable) · `engine`
- [ ] **EF-16** – Web Worker streaming protocol and client · `engine` `infra`
- [ ] **EF-17** – Golden tests against known compounds · `testing` `engine`

## M3 – Output Metrics Engine

The full metric catalogue: thermodynamics, structure, material class, electronic properties, reactivity, hazards, confidence and ranking.

Exit criteria: every result exposes a complete metric set with provenance, and the unknown bucket is a first-class outcome.

- [ ] **EF-18** – Thermodynamic metrics module (ΔH, ΔG, ΔS, energy, heat) · `engine`
- [ ] **EF-19** – Structural and geometric metrics module · `engine`
- [ ] **EF-20** – Material classification module (metal, salt, ceramic, ...) · `engine`
- [ ] **EF-21** – Electronic, magnetic and optical estimates · `engine`
- [ ] **EF-22** – Reactivity, acidity/basicity, catalysis and corrosion · `engine`
- [ ] **EF-23** – Safety and hazard flags module · `engine` `research`
- [ ] **EF-24** – Confidence model and unknown-combination fallback · `engine`
- [ ] **EF-25** – Result ranking, dedupe and top-N selection · `engine`

## M3B – Reality & Feasibility Layer

Checks a virtual result against the real world: element abundance on Earth, required conditions, resources, cost, circumstance triggers and a weighted success/failure visualization.

Exit criteria: every result gets a reality verdict with reasons, and the app can show "works in silico, fails in practice".

- [ ] **EF-63** – Earth-abundance, natural occurrence and isotope availability data · `data`
- [ ] **EF-64** – Reality-check metrics: natural occurrence, synthesis feasibility, conditions · `engine`
- [ ] **EF-65** – Reaction circumstance triggers (water, air, acid, heat, ...) · `engine`
- [ ] **EF-66** – Weighted success/failure visualization (where it falls) · `3d` `ui`
- [ ] **EF-67** – Virtual-vs-reality verdict panel · `ui` `engine`

## M4 – 3D Visualization

Interactive 3D atoms, bonds, lattices and formation animations with performance guards and a 2D fallback.

Exit criteria: the top-N results render as animated 3D scenes at 60fps on a mid-range machine, with a working non-WebGL fallback.

- [ ] **EF-26** – Instanced atom and bond renderer · `3d`
- [ ] **EF-27** – Force-directed 3D molecular layout · `3d`
- [ ] **EF-28** – Metal and alloy lattice renderer · `3d`
- [ ] **EF-29** – Formation animation (fly-in, bonds, exo/endo energy) · `3d`
- [ ] **EF-30** – In-scene metric labels and tooltips · `3d` `ui`
- [ ] **EF-31** – Multi-result carousel for top-N scenes · `3d` `ui`
- [ ] **EF-32** – Performance guards (LOD, caps, frame budget) · `3d` `testing`
- [ ] **EF-33** – 2D SVG molecule fallback view · `3d` `ui`

## M5 – Negative & Exotic Bonding Diff Mode

Allow unusual (negative / exotic) bonding inputs, warn clearly, and explain what changed with a before/after animation.

Exit criteria: any exotic input produces an output, a warning, and a diff narrative showing why the metrics changed.

- [ ] **EF-34** – Signed electron-shift bond model · `engine`
- [ ] **EF-35** – Warning system (inline badges, 3D rings, severity panel) · `engine` `ui` `3d`
- [ ] **EF-36** – Baseline-vs-modified dual-run diff engine · `engine`
- [ ] **EF-37** – Before/after diff animation and "what changed & why" panel · `3d` `ui` `engine`
- [ ] **EF-38** – Always-produce-output guarantee and fuzz tests · `testing` `engine`

## M6 – Experiment Runner & Explanation

Treat a combination as a configurable experiment: conditions, progress, comparison, narrative and export.

Exit criteria: a researcher can configure, run, compare, understand and export a reproducible experiment.

- [ ] **EF-39** – Experiment configuration (T, P, catalyst, duration, presets) · `ui` `engine`
- [ ] **EF-40** – Heuristic reaction-progress animation · `3d` `engine`
- [ ] **EF-41** – Compare mode (side-by-side scenes and metric table) · `ui` `3d`
- [ ] **EF-42** – Explanation engine (rules to plain-language narrative) · `engine`
- [ ] **EF-43** – Run export (JSON/CSV/PNG) and shareable permalink · `ui` `infra`
- [ ] **EF-44** – Session history log · `ui`

## M7 – Research Features & Accessibility

The features that make it usable at scale: result browsing, collections, reports, citation, accessibility, responsiveness and performance tuning.

Exit criteria: WCAG-AA pass on main flows, docs site live, benchmark report committed.

- [ ] **EF-45** – Result browser (search, filter, sort, virtualized) · `ui`
- [ ] **EF-46** – Collections: save, load, import, export · `ui`
- [ ] **EF-47** – Report generator (Markdown/PDF) · `ui` `docs`
- [ ] **EF-48** – CITATION.cff and Zenodo DOI release workflow · `docs` `infra`
- [ ] **EF-49** – Accessibility pass (keyboard, ARIA, contrast, reduced motion) · `ui` `testing`
- [ ] **EF-50** – Responsive layout (desktop, tablet, mobile) · `ui`
- [ ] **EF-51** – Performance benchmarks and worker tuning · `testing` `engine`
- [ ] **EF-52** – Documentation site (usage, methodology, limitations) · `docs`

## M8 – v1.0 Non-Commercial Release

Public, citable, tested 1.0 for research and education use under the non-commercial license.

Exit criteria: v1.0.0 tagged, demo live on GitHub Pages, DOI archived, feedback channel open.

- [ ] **EF-53** – Finalize license, owner attribution and name policy · `docs` `infra`
- [ ] **EF-54** – Safety, ethics and accuracy disclaimers · `docs` `ui`
- [ ] **EF-55** – Playwright end-to-end suite and regression corpus · `testing`
- [ ] **EF-56** – Deploy demo to GitHub Pages · `infra`
- [ ] **EF-57** – Release v1.0.0 (tag, notes, feedback template) · `docs` `infra`

## M9 – Post-1.0 Commercial Path (future)

Deferred work for turning Element Forge into a commercial product for researchers. Not part of the non-commercial release.

Exit criteria: a validated commercial offering built on the open core.

- [ ] **EF-58** – Licensing and commercial model review · `research` `docs`
- [ ] **EF-59** – Backend compute service (xTB / RDKit / Open Babel) · `engine` `infra`
- [ ] **EF-60** – Accounts, cloud workspaces and sharing · `infra`
- [ ] **EF-61** – Billing and paid tiers · `infra`
- [ ] **EF-62** – Research-partner validation program · `research`
