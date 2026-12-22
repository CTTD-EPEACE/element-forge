# Methodology

Element Forge estimates the outcome of elemental combinations with a layered,
rule-based model. This document explains how estimates are produced and where
they stop being trustworthy.

## Layers

1. **Dataset facts** - measured element properties (electronegativity,
   ionization energies, radii, phase-change points, ...) with a source and a
   confidence.
2. **Periodic-trend interpolation** - missing properties for heavy / synthetic
   elements are interpolated from neighbours in the periodic table.
3. **Rules** - valence/octet rules, oxidation-state preferences, bond-type
   classification (ionic vs covalent vs metallic), charge balance.
4. **Heuristics** - scoring functions for plausibility, material class and
   hazards that combine the layers above.

## Confidence labels

| Label | Meaning |
| --- | --- |
| `measured` | Directly from a measured dataset value |
| `derived` | Computed from measured values (e.g. electronegativity difference) |
| `interpolated` | Estimated from periodic trends / nearest neighbours |
| `speculative` | Rule fired outside its validated range (e.g. exotic oxidation state) |
| `unknown` | No rule matched; shown with the nearest known analog |

A combination is never rejected because of low confidence. Exotic inputs (for
example forcing an element into an unusual negative oxidation state) are
allowed, computed, and flagged with warnings - the user asked to see them.

The exact rules (bond typing, VSEPR, formal charge, bond order, ...) are in
[CHEMISTRY_MODEL.md](CHEMISTRY_MODEL.md).

## Calibration

The engine is regression-tested against known compounds and materials
(H₂O, NaCl, CH₄, CO₂, NH₃, Fe-C alloy, ...). Tests assert *direction and
classification* (e.g. "ionic, exothermic, solid at STP"), not exact numbers,
because the model is heuristic.

## What the tool is not

- It is not a quantum-chemistry solver.
- It is not a predictor of real laboratory outcomes.
- It is not synthesis guidance. Hazard flags are informational only.

## Roadmap to higher fidelity

Post-1.0, an optional backend compute service (xTB, RDKit, Open Babel) can supply
genuinely derived numbers alongside the heuristic ones. Metrics keep their
provenance, so users can compare heuristic vs. computed values side by side.
