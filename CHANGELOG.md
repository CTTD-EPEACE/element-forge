# Changelog

All notable changes to Element Forge are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.0.1] - 2026-12-23

- Published the Zenodo archive and DOI: `10.5281/zenodo.25580360`
  (https://zenodo.org/records/25580360).
- Recorded the DOI in `CITATION.cff`, the README badge and the release notes.
- Made the repository and the GitHub Pages demo public
  (https://cttd-epeace.github.io/element-forge/).
- No application behaviour changed.

## [1.0.0] - 2026-12-23

First citable research-preview release. Live at
[eforge.cegcorp.org](https://eforge.cegcorp.org/).

### Added

- **Chemistry engine**: oxidation-state assignment (including negative states),
  bond classification and bond order, VSEPR structure, thermodynamic metrics
  (ΔH, ΔG, ΔS, heat, energy), material classification with phase, electronic /
  magnetic / optical estimates, reactivity with acid-base and redox character,
  hazard flags, circumstance triggers, Earth-abundance reality checks,
  aggregate confidence with nearest known analog, signed electron shifts, and
  result ranking with dedupe.
- **Workbench** with drag & drop and keyboard flows, unlimited element counts,
  and preview modes for structure, lattice, formation, reaction progress,
  factors, verdict, diff, compare, export, history, states of matter, result
  browser, collections and report.
- **Experiment conditions** (temperature, pressure, catalyst, duration,
  environment, presets) flowing into every metric and into a reproducible run
  manifest (`runId`).
- **3D visualization**: instanced atoms and bonds, force-directed layout, unit
  cell lattices, formation animation, metric labels, top-N carousel, performance
  guards and a 2D SVG fallback.
- **Exotic bonding diff mode**: signed electron shifts, grouped warnings with
  3D halos, baseline-vs-modified diffs and a "what changed & why" narrative.
- **Research features**: virtualized result browser, collections, Markdown /
  PDF reports, JSON / CSV / PNG export, compressed permalinks, session history,
  and Mixpanel analytics (opt-in via `.env`).
- **Documentation site** generated from `docs/`, with a complete metric
  glossary, interpretation guide and FAQ.

### Accessibility

- axe-core clean main view, skip link, visible focus, WCAG AA contrast,
  colour-blind-safe palette, reduced-motion support and text alternatives for
  every canvas view.

### Known limitations

- Heuristic estimates only - no quantum-chemistry calculation.
- Kinetics, polymorphs, isotopes and solvent effects are not modelled.
- Hazard flags are informational and incomplete.
- Some superheavy-element values are interpolated from the source datasets.

### Safety

This is a research and education tool. It does **not** provide synthesis
instructions, and hazard flags are not a safety assessment. See the LICENSE
(PolyForm Noncommercial 1.0.0) for the terms of use.
