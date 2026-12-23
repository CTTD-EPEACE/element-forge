# Usage

## Quick start

Use the live app at [eforge.cegcorp.org](https://eforge.cegcorp.org/), or run it
locally:

```bash
npm install
npm run dev
```

## Walkthrough

1. **Pick elements.** Click (or focus + `Space`) a tile in the periodic table and
   press `Enter` to add it to the workbench, or drag it onto the workbench.
   Counts are unlimited - `+` / `-` adjust them on each chip.
2. **Set conditions.** Temperature, pressure, catalyst, duration and environment
   (air / inert / aqueous / vacuum) drive the phase, the Gibbs energy and the
   run manifest. Presets: STP, High T, Aqueous, Inert.
3. **Read the preview.** Every preview mode is explained in the
   [metric glossary](METRICS.md):
   - **Molecular** - the 3D structure (SVG without WebGL)
   - **Lattice** - unit cell for metals, alloys and salts
   - **Formation** - atoms fly in and bonds form
   - **Progress** - the energy path with a barrier
   - **Factors** - weighted success / failure gauges, tunable with sliders
   - **Verdict** - virtual verdict vs reality check
   - **Diff** - pin a baseline, then see what changed and why
   - **Compare** - 2-4 pinned results side by side
   - **Export** - JSON / CSV / PNG and a permalink
   - **History** - recorded runs, restore after a reload
   - **States** - bonding in solid, liquid, gas and plasma
   - **Browser** - generate, search, filter and sort a ranked result set
   - **Collections** - named groups of runs, importable / exportable
   - **Report** - a Markdown / PDF report of the run

## Reproducibility

Every run has a manifest (inputs, conditions, options, seed, engine and dataset
versions) and a short `runId`. A permalink in the Export panel restores the
exact run - the same manifest always produces the same result.
