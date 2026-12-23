# Element Forge v1.0.0 - research preview

Element Forge is a browser-based research tool for exploring elemental
combinations with heuristic chemistry metrics and interactive 3D scenes.

## Highlights

- **Chemistry engine** with oxidation states (negative states included), bond
  classification and order, VSEPR structure, thermodynamics, material class and
  phase, electronic / magnetic / optical estimates, reactivity, hazards,
  circumstance triggers, Earth-abundance reality checks, aggregate confidence
  with a nearest known analog, electron shifts and result ranking.
- **Workbench** with drag & drop and keyboard flows, unlimited element counts,
  and 15 preview modes (structure, lattice, formation, progress, factors,
  verdict, diff, compare, export, history, states, result browser, collections,
  report).
- **Experiment conditions** (T, P, catalyst, duration, environment, presets)
  that flow into the metrics and into a reproducible run manifest (`runId`).
- **3D scenes** built from instanced meshes, with a 2D SVG fallback, performance
  guards and reduced-motion support.
- **Research workflow**: virtualized result browser, collections, Markdown / PDF
  reports, JSON / CSV / PNG export, compressed permalinks and a persisted
  session history.
- **Documentation site** with a complete metric glossary and interpretation
  guide.

## Demo

- Public app: https://eforge.cegcorp.org/
- Documentation: https://eforge.cegcorp.org/docs/
- GitHub Pages build (organization members; the repository is private):
  https://silver-adventure-okjmp53.pages.github.io/

## Known limitations

- Heuristic estimates, not a simulation - no quantum-chemistry calculation.
- Kinetics, crystal polymorphs, isotopes and solvent effects are not modelled.
- Hazard flags are informational and incomplete.
- Some superheavy-element values are interpolated from the source datasets.

## Citation and DOI

`CITATION.cff` is ready. A DOI is pending the Zenodo deposit (see
`docs/RELEASING.md`); it will be added here and to the README once minted.

## Safety

Element Forge does **not** provide synthesis instructions, and hazard flags are
not a safety assessment. See the in-app notice and `docs/FAQ.md`.

**Full changelog:** https://github.com/CTTD-EPEACE/element-forge/blob/main/CHANGELOG.md
