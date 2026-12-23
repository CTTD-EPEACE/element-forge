# Metric glossary

Every metric the app shows, with its unit and what it means. Confidence is one
of `measured`, `derived`, `interpolated`, `speculative` or `unknown` (see
[Reading the results](INTERPRETATION.md)).

## Element data

| Metric | Unit | Meaning |
| --- | --- | --- |
| Atomic mass | u | Standard atomic weight (most stable isotope for synthetic elements) |
| Electronegativity | - | Pauling scale; missing for some elements |
| Ionization energy | eV | Successive ionization energies |
| Electron affinity | eV | Energy released when an electron is added |
| Covalent / van der Waals radius | pm | Atomic size estimates |
| Oxidation states | - | Observed states, signed (negative states are first-class) |
| Phase at STP | - | Solid / liquid / gas at 273 K, 100 kPa |
| Melting / boiling point | K | Where known |
| Density | g/cm³ | Where known |
| Crust / ocean / atmosphere abundance | ppm | Mass (crust, ocean) and volume (atmosphere) |
| Isotope availability | - | Stable isotope exists, and common / trace / synthetic-only |
| Commodity hint | - | Dated, qualitative supply note |
| Hazards | - | Informational markers only - not a safety assessment |

## Oxidation, bonding and electron shifts

| Metric | Unit | Meaning |
| --- | --- | --- |
| Oxidation state | e | Assigned signed state per element |
| Bond type | - | Ionic, polar-covalent, covalent, metallic, coordinate, hydrogen |
| Bond order | - | Simplified MO filling; **may be negative** for exotic states |
| Electronegativity difference (ΔEN) | - | Pauling difference across a bond |
| Ionic character | % | `1 - exp(-ΔEN² / 4)` |
| Bond length | pm | Estimated from radii and bond order |
| Bond energy | kJ/mol | Estimated dissociation energy |
| Electron shift | e | Signed electrons moved along a bond by its polarity |
| Partial charge | e | Per-atom average accumulated from the shifts |
| Charge conservation | - | Sum of count × partial charge; must be ~0 |
| Exotic elements | - | Elements whose shifts contradict electronegativity or use forced states |

## Structure and material

| Metric | Unit | Meaning |
| --- | --- | --- |
| VSEPR geometry | - | Electron-domain geometry from the steric number |
| Molecular shape | - | Geometry after removing lone pairs |
| Hybridisation | - | sp, sp², sp³, sp³d, sp³d² |
| Steric number / bond pairs / lone pairs | - | VSEPR inputs |
| Ideal bond angle | ° | From the electron-domain geometry |
| Average bond length | pm | Mean estimated bond length |
| Coordination number | - | Distinct bonded partners of the busiest atom |
| Bonds per atom | - | Bond density |
| Lattice | - | FCC, BCC, HCP, diamond, rock-salt, perovskite, ... |
| Material class | - | Metal, alloy, intermetallic, salt, acid, base, ceramic, polymer, glass-former, semiconductor, insulator, inert gas, unknown |
| Phase | - | Solid, liquid, gas or plasma at the chosen conditions |
| Density | g/cm³ | Dataset value or a molar-volume estimate |
| Hardness | Mohs | Class/bond heuristic; unknown for gases |

## Electronic, magnetic and optical

| Metric | Unit | Meaning |
| --- | --- | --- |
| Conductivity class | - | Conductor, semiconductor, insulator, unknown |
| Band gap | eV | 0 for conductors; estimated from class and ionic character |
| Absorption edge | nm | `1240 / band gap` |
| Magnetism | - | Ferro-, antiferro-, para-, diamagnetic (estimate) |
| Colour | name + hex | CPK mix tinted onto a class base colour - a display hint |
| Transparency | - | Transparent, translucent, opaque |
| Refractive index | - | Unknown for conductors (they reflect) |
| Fluorescence / piezoelectric hint | - | Likely / possible / unlikely / unknown |

## Reactivity, safety and circumstances

| Metric | Unit | Meaning |
| --- | --- | --- |
| Reactivity index | 0-1 | How readily the mix reacts (0 inert) |
| Redox character | - | Strong oxidizer → strong reducer, inert, redox-active |
| Acid/base character | - | Acidic, basic, amphoteric, neutral |
| Catalytic potential | 0-1 | Likelihood of catalysing a reaction |
| Corrosion resistance | 0-1 | Resistance to oxidation |
| Incompatibilities | - | Hostile pairings with trigger, severity and rule |
| Hazard flags | - | Dataset and compound hazards with severity and a permanent disclaimer |
| Trigger hints | - | Water, air, heat, light, pressure, catalyst, ... with severity and kinetics |

## Confidence, reality and verdicts

| Metric | Unit | Meaning |
| --- | --- | --- |
| Weakest link | - | Worst confidence among the known metrics |
| Coverage | 0-1 | Fraction of metrics that produced a value |
| Aggregate confidence | - | Weakest link, downgraded when coverage is low |
| Nearest known analog | - | Closest reference substance in property space, with the closest properties |
| Provenance | - | Dataset/engine versions, rules fired and interpolated values |
| Resource availability | 0-1 | Abundance-weighted Earth availability |
| Natural occurrence | 0-1 | Likelihood the combination occurs in nature |
| Synthesis feasibility | 0-1 | Weighted availability, energetics, conditions, catalyst, isotopes |
| Cost pressure | 0-1 | Scarcity and commodity pressure |
| Reality verdict | - | Naturally occurring / lab-synthesizable / extreme conditions / theoretical |
| Required conditions | K, kPa | Estimated temperature, pressure, environment, catalyst, energy input |
| Virtual vs reality verdict | - | Chemistry verdict reconciled with the reality verdict, with reasons |
| Plausibility | 0-1 | Weighted success factors - a ranking aid, not a probability |

## Experiment and states

| Metric | Unit | Meaning |
| --- | --- | --- |
| Conditions | K, kPa, s | Temperature, pressure, catalyst, duration, environment |
| Run id / manifest | - | Stable hash and the full reproducibility record |
| Activation energy | kJ/mol | Barrier estimate for the reaction profile |
| Reaction stages | kJ/mol | Reactants (0), transition (barrier), products (ΔH) |
| Bond retention per state | 0-1 | How much bonding survives in solid / liquid / gas / plasma |
| Carriers per state | - | None, ions, electrons, both or molecules |
