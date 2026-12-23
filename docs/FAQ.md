# FAQ, limitations and disclaimer

## FAQ

**Can Element Forge tell me how to make a compound?**
No. It estimates properties of a composition. It is not a synthesis planner and
gives no procedures.

**Why is a value `unknown`?**
The data or a rule was missing. Unknown is deliberate - the engine never fills a
gap with a made-up zero. The nearest analog is shown when one exists.

**Why do two similar combinations get different material classes?**
Classification is a scored rule set. The rules that fired are shown in the
warning panel and the report, so you can see the reasoning.

**Is the 3D colour the real colour?**
No - it is a display hint (CPK colours tinted by material class), useful for
telling atoms apart in a scene.

**Can I reproduce a run?**
Yes. Every run has a manifest and a `runId`; the permalink in the Export panel
restores it exactly (seed included).

## Limitations

- Heuristic estimates only - no quantum-chemistry calculation.
- Kinetics (rates, activation in detail), crystal polymorphs, isotopes and
  solvent effects are not modelled.
- Bonding is estimated per element pair, not from a full molecular graph.
- Earth abundance is curated reference data with order-of-magnitude accuracy.
- Hazard flags are informational and incomplete.
- Some superheavy-element data is interpolated from the source datasets.

## Disclaimer

Element Forge produces **heuristic models, not laboratory results**. Outputs are
estimates for exploration and education. They are **not synthesis instructions**
and must not be used to plan experiments with hazardous materials. Nothing here
is a substitute for professional chemistry, safety or regulatory review.

Hazard flags are informational only: consult the substance safety data sheet
(SDS) and a qualified professional before handling any material.

## Citation

```bibtex
@software{element_forge,
  title  = {Element Forge},
  author = {{CTTD EPEACE PRIVATE LIMITED}},
  year   = {2026},
  note   = {Research tool},
  doi    = {10.5281/zenodo.25580360},
  url    = {https://github.com/CTTD-EPEACE/element-forge}
}
```

Machine-readable metadata: `CITATION.cff`. Release and DOI steps:
[Releasing](RELEASING.md).

## License

**PolyForm Noncommercial 1.0.0 (current)** - free for research, education and
personal use. A commercial license is planned for later. See the LICENSE file
for the terms.
