# Element data quality report

Generated from `src/data/elements.json` (dataset v0.2.0, 2026-12-23) by `node scripts/element-report.mjs`.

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
| crust abundance | 106 | 12 | Ar, Kr, Xe, Po, At, Rn, Fr, Ra, Ac, Pa, Np, Pu |
| ocean abundance | 62 | 56 | Be, Al, Sc, Ti, V, Cr, Co, Ni, Ga, Ge, As, Se … (56 total) |
| atmosphere abundance | 35 | 83 | Li, Be, B, F, Na, Mg, Al, Si, P, S, Cl, K … (83 total) |

Required fields (atomic number, symbol, name, mass, category, block, group, period, configuration, oxidation states, phase, provenance, ...) are present for all elements or fail the schema.

## Provenance

| Confidence | Entries |
| --- | ---: |
| measured | 2342 |
| derived | 786 |
| unknown | 471 |
| speculative | 152 |
| interpolated | 25 |

| Source | Entries |
| --- | ---: |
| PTJ | 1974 |
| derived | 786 |
| unknown | 471 |
| PubChem | 227 |
| curated | 118 |
| Taylor & McLennan 1985 / Wedepohl 1995 crustal abundance (via CRC) | 80 |
| curated isotope table | 41 |
| Seawater composition (CRC / Wikipedia) | 36 |
| curated commodity hint | 34 |
| Standard dry-air composition (NASA / CRC) | 9 |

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

## Earth abundance

Crust: **106 / 118** elements populated, ocean: **62**, atmosphere: **35**. Values are ppm by mass (crust, ocean) and ppm by volume (atmosphere); `null` means no published value.

### Most abundant in the crust (ppm by mass)

| Element | Crust ppm |
| --- | ---: |
| O (Oxygen) | 461000 |
| Si (Silicon) | 282000 |
| Al (Aluminium) | 82300 |
| Fe (Iron) | 56300 |
| Ca (Calcium) | 41500 |
| Na (Sodium) | 23600 |
| Mg (Magnesium) | 23300 |
| K (Potassium) | 20900 |
| Ti (Titanium) | 5650 |
| H (Hydrogen) | 1400 |

### Rarest in the crust (ppm by mass)

| Element | Crust ppm |
| --- | ---: |
| Re (Rhenium) | 0.0007 |
| Ir (Iridium) | 0.001 |
| Te (Tellurium) | 0.001 |
| Rh (Rhodium) | 0.001 |
| Ru (Ruthenium) | 0.001 |
| Os (Osmium) | 0.0015 |
| Au (Gold) | 0.004 |
| Pt (Platinum) | 0.005 |
| Ne (Neon) | 0.005 |
| He (Helium) | 0.008 |

- All synthetic elements have zero natural abundance.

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
- Earth abundance is curated (EF-63): ppm by mass for crust and ocean, ppm by volume for the atmosphere, each with its own provenance.
- Superheavy-element values are frequently interpolated in the source; check each field's `provenance`.
- Hazard markers are curated and speculative; the engine must link the disclaimer.
