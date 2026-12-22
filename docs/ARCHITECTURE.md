# Architecture

## Layered design

```
┌─────────────────────────────────────────────────────────────┐
│ UI (React, Tailwind)                                        │
│   periodic table · workbench · results browser · panels     │
├─────────────────────────────────────────────────────────────┤
│ Store (Zustand)                                             │
│   selection state · run state · history · collections        │
├─────────────────────────────────────────────────────────────┤
│ Scene (react-three-fiber)                                   │
│   molecule renderer · lattice renderer · animations · HUD    │
├─────────────────────────────────────────────────────────────┤
│ Chemistry engine (Web Worker, pure TypeScript)              │
│   element data → combination generator → metrics → ranking  │
└─────────────────────────────────────────────────────────────┘
```

The **chemistry engine is a pure, deterministic library**. It never touches the
DOM. The UI sends a run request, the worker streams results back, and the scene
layer renders whatever is currently selected. This separation means every metric
can be unit-tested without a browser.

## Determinism and reproducibility

Every run is described by a **manifest**:

```ts
interface RunManifest {
  inputs: ElementMix          // multiset of element counts
  conditions: { temperature: number; pressure: number; catalyst?: string }
  options: EngineOptions      // sampling, filters, exotic bonding, seed
  seed: number
  engineVersion: string
  datasetVersion: string
}
```

The manifest is hashed to a `runId`. Same manifest + same engine version =
same output. Manifests can be exported (JSON) and encoded into a shareable
permalink. This is a hard requirement for research use.

## Combination generation

A mix is a **multiset** of elements plus an optional **bond graph**. Because the
space is combinatorial (astronomically large for large mixes), the generator:

- enumerates lazily in batches (never materializes the full space),
- supports seeded uniform sampling when enumeration is impractical,
- applies user filters (stable only, exclude radioactive, max atoms, ...) *after*
  generation, never as a hidden hard cap,
- streams results with progress and cancellation.

## Worker protocol

```
UI → worker:  { type: 'run', manifest }
worker → UI:  { type: 'batch', results }
              { type: 'progress', done, estimatedTotal }
              { type: 'warning', warnings }
              { type: 'done', runId }
UI → worker:  { type: 'cancel' }
```

## Metric model

Every output metric is a record, never a bare number:

```ts
interface Metric {
  id: string
  value: number | string | null
  unit?: string
  confidence: 'measured' | 'derived' | 'interpolated' | 'speculative' | 'unknown'
  source: 'dataset' | 'rule' | 'model' | 'interpolation'
  notes?: string
}
```

This is what makes the tool honest: the UI can always show *how* a number was
obtained, and the "unknown" bucket is a first-class result instead of a crash.

## Rendering strategy

- Instanced meshes for atoms and bonds; LOD spheres.
- Cap concurrently rendered structures (~50); the result list is virtualized.
- Animations pause off-screen and respect `prefers-reduced-motion`.
- A 2D SVG molecule view is always available as a fallback.

## Folder layout

```
src/
  components/   UI building blocks (periodic table, workbench, panels)
  data/         element dataset + zod schemas
  engine/       pure chemistry engine (types, rules, metrics, ranking)
  scene/        3D renderers and animation components
  store/        Zustand stores
  workers/      worker entry + protocol client
  test/         test setup and fixtures
docs/           architecture, methodology, dataset notes
scripts/        roadmap data + GitHub seeding tools
```

## Future: real quantum chemistry

The heuristic engine can later be complemented by a backend compute service
(xTB, RDKit, Open Babel) without changing the UI contracts - metrics simply gain
`confidence: 'derived'` from a real model. This is tracked in the post-1.0
milestone.
