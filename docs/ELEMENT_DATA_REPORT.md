# Element data quality report

Generated from `src/data/elements.json` (dataset v0.1.0, 2026-12-22) by `node scripts/element-report.mjs`.

**118 elements**, all with unique atomic numbers and symbols. 20 elements have at least one negative oxidation state.

## Field coverage

| Field | Present | Missing | Missing elements |
| --- | ---: | ---: | --- |
| Pauling electronegativity | 100 | 18 | He, Ne, Ar, Rf, Db, Sg, Bh, Hs, Mt, Ds, Rg, Cn … (18 total) |
| ionization energies | 104 | 14 | Db, Sg, Bh, Hs, Mt, Ds, Rg, Cn, Nh, Fl, Mc, Lv … (14 total) |
| electron affinity | 109 | 9 | Rf, Db, Sg, Bh, Hs, Mt, Ds, Cn, Fl |
| covalent radius | 95 | 23 | Fr, Bk, Cf, Es, Fm, Md, No, Lr, Rf, Db, Sg, Bh … (23 total) |
| van der Waals radius | 55 | 63 | Ti, V, Cr, Mn, Fe, Co, Y, Zr, Nb, Mo, Tc, Ru … (63 total) |
| melting point | 110 | 8 | Db, Sg, Bh, Hs, Mt, Ds, Rg, Og |
| boiling point | 107 | 11 | Fm, Md, No, Lr, Db, Sg, Bh, Hs, Mt, Ds, Rg |
| density | 114 | 4 | Fm, Md, No, Lr |
| crust abundance (EF-63) | 0 | 118 | H, He, Li, Be, B, C, N, O, F, Ne, Na, Mg … (118 total) |
| ocean abundance (EF-63) | 0 | 118 | H, He, Li, Be, B, C, N, O, F, Ne, Na, Mg … (118 total) |
| atmosphere abundance (EF-63) | 0 | 118 | H, He, Li, Be, B, C, N, O, F, Ne, Na, Mg … (118 total) |

Required fields (atomic number, symbol, name, mass, category, block, group, period, configuration, oxidation states, phase, provenance, ...) are present for all elements or fail the schema.

## Provenance

| Confidence | Entries |
| --- | ---: |
| measured | 2201 |
| unknown | 513 |
| derived | 472 |
| speculative | 118 |

| Source | Entries |
| --- | ---: |
| PTJ | 1974 |
| unknown | 513 |
| derived | 472 |
| PubChem | 227 |
| curated | 118 |

## Categories

| Category | Elements |
| --- | ---: |
| transition-metal | 41 |
| lanthanide | 15 |
| actinide | 15 |
| post-transition-metal | 9 |
| nonmetal | 7 |
| noble-gas | 7 |
| alkali-metal | 6 |
| alkaline-earth-metal | 6 |
| metalloid | 6 |
| halogen | 6 |

## Phase at STP

| Phase | Elements |
| --- | ---: |
| solid | 104 |
| gas | 11 |
| liquid | 3 |

## Hazard markers

> Informational only - not a safety assessment.

| Hazard | Elements |
| --- | ---: |
| radioactive | 37 |
| toxic | 15 |
| corrosive | 7 |
| oxidizer | 3 |
| flammable | 2 |
| asphyxiant | 1 |

## Elements with the most missing optional fields

| Element | Missing (excl. abundance) |
| --- | ---: |
| Db (Dubnium) | 7 / 8 |
| Sg (Seaborgium) | 7 / 8 |
| Bh (Bohrium) | 7 / 8 |
| Hs (Hassium) | 7 / 8 |
| Mt (Meitnerium) | 7 / 8 |
| Ds (Darmstadtium) | 7 / 8 |
| Rg (Roentgenium) | 6 / 8 |
| Cn (Copernicium) | 5 / 8 |
| Fl (Flerovium) | 5 / 8 |
| Og (Oganesson) | 5 / 8 |

## Notes

- `null` means unknown, never zero.
- Earth-abundance fields are intentionally empty until EF-63.
- Superheavy-element values are frequently interpolated in the source; check each field's `provenance`.
- Hazard markers are curated and speculative; the engine must link the disclaimer.
