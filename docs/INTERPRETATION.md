# Reading the results

## Confidence

Every value carries a confidence:

| Confidence | Meaning |
| --- | --- |
| `measured` | Directly from a measured dataset value |
| `derived` | Computed from measured values or a hard rule |
| `interpolated` | Estimated from periodic trends / nearest neighbours |
| `speculative` | A rule fired outside its validated range |
| `unknown` | No data - shown as `unknown`, **never** as zero |

The aggregate confidence for a run is the **weakest link** among its known
metrics, downgraded when **coverage** (how many metrics produced a value) is
low. A result that knows little can never look confident.

## The unknown bucket

`unknown` is a first-class outcome. When no material class matches, the engine
says so and reports the nearest analog (with the properties that were closest)
instead of guessing silently. An unknown result always explains why.

## Best / worst markers

In compare mode and the factor gauges, `best` and `worst` are written as text
next to the number - colour is never the only signal. Directional metrics say
which end is better (e.g. lower ΔG is better); neutral metrics (density, band
gap) are not ranked.

## Virtual vs reality

The app shows two verdicts side by side:

- **Virtual** - the chemistry view: plausibility and thermodynamic stability.
- **Reality** - the feasibility view: Earth abundance, required conditions,
  cost and isotope availability.

When they disagree the panel lists concrete reasons (scarce inputs, extreme
temperature, high cost, ...). A mismatch is never shown without an explanation.

## What the numbers are not

They are not probabilities, not lab results and not synthesis instructions. The
plausibility score is a ranking aid; the 3D colour is a display hint; hazard
flags are informational only.
