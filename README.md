# Element Forge

> Forge elements into combinations and explore the outputs in 3D.

Element Forge is a **non-commercial, browser-based research tool** for exploring
what happens when you combine periodic-table elements. Drag elements onto a
workbench, generate every combination you can think of (the engine has no hard
cap on elements per mix or bond count), and inspect heuristic output metrics -
energy, heat, phase, material class, bonding, hazards - as interactive 3D scenes.

> **Status: pre-alpha scaffold.** The stack and repo are set up; the engines and
> UI described below are tracked in [ROADMAP.md](ROADMAP.md).

## Why

Real chemistry of arbitrary element combinations is a research-grade problem.
Element Forge is built as an honest **heuristic exploration tool**: every metric
is labelled with its provenance and confidence, unknown regions are shown as
unknown, and users can see *where* the model is uncertain - which is exactly what
makes it useful for researchers.

## Planned features

- Full periodic table with drag & drop (mouse and keyboard)
- Unbounded combination generation (lazy, streamed from a Web Worker)
- Output metrics: thermodynamics, structure, material class, electronic /
  magnetic / optical estimates, reactivity, hazards, confidence
- 3D atom / bond / lattice scenes with formation animations
- Negative / exotic oxidation states with warnings that never block output
- Baseline-vs-modified **diff mode**: what changed after a change, and why
- Deterministic, reproducible runs (seeded) with export and permalinks

## Stack

- React 19 + TypeScript + Vite
- Three.js via `@react-three/fiber` and `@react-three/drei`
- Zustand for state, Zod for data validation
- Tailwind CSS v4
- Vitest for tests, Web Workers for the chemistry engine

## Getting started

```bash
npm install
npm run dev      # start the dev server
npm run build    # type-check and build
npm run lint     # lint
npm run test     # unit tests (watch mode)
```

### Analytics configuration

Mixpanel is optional and configured only through the environment:

```bash
cp .env.example .env
# then fill in:
# VITE_MIXPANEL_TOKEN=<your Mixpanel project token>
# VITE_MIXPANEL_HOST=https://api-eu.mixpanel.com
```

`.env` is gitignored. With no token the app loads no analytics SDK and sends
nothing.

## Documentation

- [ROADMAP.md](ROADMAP.md) - milestones, tasks and acceptance criteria
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) - system design
- [docs/METHODOLOGY.md](docs/METHODOLOGY.md) - how metrics are estimated, and limits
- [docs/CHEMISTRY_MODEL.md](docs/CHEMISTRY_MODEL.md) - the chemistry rules the engine reasons with
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md) - element fields, units and provenance
- [CONTRIBUTING.md](CONTRIBUTING.md) - development workflow

## License

[PolyForm Noncommercial 1.0.0](LICENSE) - free for non-commercial research,
education and personal use. Commercial use is not granted; commercial licensing
may be offered in the future. See the license text for details.

## Disclaimer

Element Forge produces **heuristic models, not laboratory results**. Outputs are
estimates for exploration and education. They are **not synthesis instructions**
and must not be used to plan experiments with hazardous materials. Nothing here
is a substitute for professional chemistry, safety or regulatory review.
