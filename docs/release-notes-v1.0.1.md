# Element Forge v1.0.1 - research preview

Element Forge is a browser-based research tool for exploring elemental
combinations with heuristic chemistry metrics and interactive 3D scenes.

**Archived release - DOI: [10.5281/zenodo.25580360](https://doi.org/10.5281/zenodo.25580360)**
([Zenodo record](https://zenodo.org/records/25580360))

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
- GitHub Pages build: https://cttd-epeace.github.io/element-forge/

## Known limitations

- Heuristic estimates, not a simulation - no quantum-chemistry calculation.
- Kinetics, crystal polymorphs, isotopes and solvent effects are not modelled.
- Hazard flags are informational and incomplete.
- Some superheavy-element values are interpolated from the source datasets.

## Citation

```bibtex
@software{element_forge,
  title  = {Element Forge},
  author = {{CTTD EPEACE PRIVATE LIMITED}},
  year   = {2026},
  note   = {Research tool},
  doi    = {10.5281/zenodo.25580360},
  url    = {https://github.com/CTTD-EPEACE/element-forge}
}
```

`CITATION.cff` carries the same metadata.

## Safety

Element Forge does **not** provide synthesis instructions, and hazard flags are
not a safety assessment. See the in-app notice and `docs/FAQ.md`.

**Full changelog:** https://github.com/CTTD-EPEACE/element-forge/blob/main/CHANGELOG.md
