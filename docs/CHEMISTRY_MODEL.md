# Chemistry model

The rules the engine reasons with. They are textbook heuristics, not a
simulation: every output is an estimate with a confidence and a source.

Sources:

- NCERT *Chemical Bonding and Molecular Structure* (`kech104.pdf`) - Lewis
  structures, formal charge, VSEPR, hybridisation, MOT, resonance, H-bonding.
- *Helpful Topics* notes (`Helpful Topics.docx`) - periodic trends and the
  formula summary below.
- [LibreTexts: Introduction to Chemistry](https://chem.libretexts.org/Courses/Anoka-Ramsey_Community_College/Introduction_to_Chemistry)

## Bond type

Determined first by the metal/nonmetal split, then refined by the Pauling
electronegativity difference ΔEN:

| Inputs | Result |
| --- | --- |
| metal + nonmetal | ionic |
| metal + metal | metallic |
| nonmetal + nonmetal, ΔEN ≥ 1.7 | ionic (polar, high ionic character) |
| nonmetal + nonmetal, 0.4 ≤ ΔEN < 1.7 | polar covalent |
| nonmetal + nonmetal, ΔEN < 0.4 | nonpolar covalent |
| H bonded to N, O, F | hydrogen bond (secondary, kept alongside the primary bond) |

ΔEN uses the dataset's `electronegativityPauling`; when either value is
missing the result is `unknown` with the nearest-group analog as a note.

## Valence, formal charge, octet

- Valence electrons come from the element's group (1-2, 13-18 → group − 10,
  etc.) or the dataset's `valenceElectrons`.
- Formal charge: `FC = V − L − B/2` (V = valence electrons, L = lone pairs,
  B = bonding electrons).
- The octet rule is a preference, not a constraint: expanded octets (period 3+)
  and hypervalent species are allowed; electron-deficient species (Be, B) are
  flagged, not rejected.

## Molecular geometry (VSEPR)

Steric number = bond pairs + lone pairs, from the lowest-energy Lewis
structure:

| Steric number | Hybridisation | Electron geometry | Angle |
| --- | --- | --- | --- |
| 2 | sp | linear | 180° |
| 3 | sp² | trigonal planar | 120° |
| 4 | sp³ | tetrahedral | 109.5° |
| 5 | sp³d | trigonal bipyramidal | 90° / 120° |
| 6 | sp³d² | octahedral | 90° |

Lone pairs turn electron geometry into molecular shape (e.g. H₂O: steric
number 4, 2 lone pairs → bent, 104.5°).

## Molecular metrics

- Bond order (MOT): `(N_b − N_a) / 2`. Zero means no net bond; **negative**
  values are possible when antibonding electrons dominate and are reported,
  not clamped (flagged as `negative-bond-order`).
- Dipole moment: `μ = q × d`, in Debye.
- Percent ionic character: `μ_observed / μ_ionic × 100`.
- Bond length scales with `1 / bond order` (higher order → shorter bond).
- Lattice enthalpy scales with `q⁺q⁻ / (r⁺ + r⁻)` for ionic solids.

## Oxidation states

Assigned from the dataset's known states, then charge-balanced. Negative
states (H⁻, O²⁻, F⁻) are first class. If a mix forces a state the element has
never been observed in, the engine still produces output: the state is
`exotic`, confidence drops to `speculative`, and a warning explains why and
what changed.

The search only chooses among observed states plus zero, so a compound that
needs an unobserved state (e.g. peroxide's O⁻¹, absent from the current
dataset) is found only when the user forces it.

## Plausibility

A weighted sum of success factors in `[-1, 1]` (charge balance, octet
satisfaction, known oxidation states, bond energy, phase compatibility,
resource availability). The score is a ranking aid, not a probability.

## What is not modelled

- Kinetics (activation barriers, reaction rates).
- Real thermodynamics for arbitrary multi-element mixtures - ΔH/ΔG are
  estimates with wide error bars.
- Isotopes, crystal polymorphs and solvent effects.
