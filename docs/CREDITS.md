# Credits

Element Forge is made by **CTTD EPEACE PRIVATE LIMITED**
([cttdepeace.com](https://www.cttdepeace.com)).

## Data sources

| Source | Used for |
| --- | --- |
| [Bowserinator/Periodic-Table-JSON](https://github.com/Bowserinator/Periodic-Table-JSON) | Physical properties, electron configurations, radii |
| [PubChem PUG REST](https://pubchem.ncbi.nlm.nih.gov/) | Oxidation states, CPK colours, fallbacks |
| CRC / published crustal abundances (Taylor & McLennan, Wedepohl) | Earth-abundance values |
| NASA / CRC dry-air composition, seawater composition | Atmosphere and ocean abundance |

Each field's source is recorded in its `provenance` entry (see the element
detail card and `docs/DATA_MODEL.md`).

## Built with

React, Three.js, `@react-three/fiber`, `@react-three/drei`, Zustand, Zod,
Tailwind CSS, Vite, Vitest and Playwright. The full third-party list and their
licenses are in the [dependency audit](DEPENDENCIES.md).

## Services

- [ScamShield-AI](https://scamshield.epeace.in/app) - URL and message classification
- Mixpanel - optional product analytics (see [Privacy](PRIVACY.md))
- GitHub - source code and issue tracking

## Standards and conventions

The project follows these conventions (it holds no ISO certification):

- **ISO 8601** timestamps and dates in manifests, history and releases.
- **ISO 639-1** language tags (`lang="en"`).
- **ISO 80000 / SI** units in the data model (K, kPa, kJ/mol, pm, g/cm³, eV).
- **WCAG 2.1 AA** accessibility targets (see [Accessibility](ACCESSIBILITY.md)).

## Citation

```bibtex
@software{element_forge,
  title  = {Element Forge},
  author = {{CTTD EPEACE PRIVATE LIMITED}},
  year   = {2026},
  note   = {Research tool},
  url    = {https://github.com/CTTD-EPEACE/element-forge}
}
```
