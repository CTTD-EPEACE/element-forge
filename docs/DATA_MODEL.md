# Element data model

The element schema lives in [`src/data/element.ts`](../src/data/element.ts) (Zod);
the full dataset lands in `src/data/elements.ts` with EF-05.

## Units are part of the field name

| Suffix | Unit |
| --- | --- |
| `U` | unified atomic mass unit |
| `Ev` | electron-volt |
| `Pm` | picometre |
| `K` | kelvin |
| `Gcm3` | grams per cubic centimetre |
| `Ppm` | parts per million (mass, unless noted) |

## null means unknown

A `null` is always "not known", never zero. A synthetic element has an
abundance of `0`; an element whose abundance was never measured has `null`.

## Provenance and confidence

Every element has a `provenance` map from field path to
`{ source, url?, confidence, note? }`. Fields without an entry are implicitly
unknown. Confidence is one of `measured`, `derived`, `interpolated`,
`speculative`, `unknown` (see [METHODOLOGY.md](METHODOLOGY.md)).

## Oxidation states are signed

`oxidationStates` is a list of `{ value, occurrence }` where `value` may be
negative (H⁻, O²⁻, F⁻). `occurrence` is `common`, `uncommon` or `exotic`.
Exotic states are allowed by the schema; the engine warns about them instead of
rejecting them.

## Earth abundance

`crustAbundancePpm`, `oceanAbundancePpm`, `atmosphereAbundancePpm` together with
`occursNaturally` and `synthetic` let the engine separate "chemically
plausible" from "possible on Earth" - the basis of the reality-check layer.

## Dataset versioning

`ElementDataset` carries a semantic `version` and an optional ISO `generatedAt`
date. Runs record the dataset version in their manifest, so results stay
reproducible when the data changes.
