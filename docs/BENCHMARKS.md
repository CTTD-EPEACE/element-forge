# Benchmarks

Measured by `src/engine/benchmark.test.ts` (`npm run test:run -- src/engine/benchmark.test.ts`).
The assertions are **soft regression thresholds**: CI fails only when a number
falls far below the measured baseline, and every measurement is printed to the
CI log so a regression is visible before it breaks.

## Hardware

| Item | Value |
| --- | --- |
| CPU | 11th Gen Intel Core i5-1135G7 @ 2.40 GHz (4 cores / 8 threads) |
| RAM | 23.7 GB |
| OS | Windows 11 (dev machine) |
| Node | v24.21.0 |
| Date | 2026-12-23 |

Numbers were measured on a laptop while other work was running, so treat them
as a conservative baseline.

## Results

| Benchmark | Measured | Soft threshold |
| --- | ---: | ---: |
| Combination generation | **28,316 / s** (20,000 in 706 ms) | > 2,000 / s |
| Evaluate 400 mixes, batches of 25 | 278 ms | < 20 s |
| Evaluate 400 mixes, batches of 50 | 257 ms | < 20 s |
| Evaluate 400 mixes, batches of 100 | **218 ms** | < 20 s |
| Evaluate 400 mixes, batches of 200 | 200 ms | < 20 s |
| Heap growth after 5,000 evaluations | **37 MB** | < 200 MB |
| Scene per-frame CPU work (118-element mix) | see EF-32 budget | < 250 ms |
| Force-layout precompute (118 atoms) | see EF-32 budget | < 1 s |

Worst / best batch ratio: **1.39** (threshold < 3).

## Interpretation

- Generation is ~14x above the threshold, leaving room for slower CI machines.
- Moving from batches of 25 to 200 saves ~28% of the evaluation time, almost
  all of it between 25 and 100. Going from 100 to 200 saves only ~8%, so
  `GENERATION_BATCH_SIZE = 100` (`src/engine/workerCore.ts`) is kept: it is
  within 10% of the best throughput while keeping progress messages frequent
  and cancellation responsive.
- Memory stays flat because the generator streams: only the last evaluation is
  retained, so 5,000 runs cost ~37 MB instead of holding 5,000 results.

## Defaults justified here

| Default | Value | Why |
| --- | --- | --- |
| `GENERATION_BATCH_SIZE` | 100 | within 10% of the best measured batch size |
| `DEFAULT_RESULT_COUNT` | 50 | a 50-result run evaluates in ~30 ms and keeps the report manageable |
| `MAX_RESULT_COUNT` | 500 | bounded UI work; deeper runs remain possible through the generator API |
| Quality presets (`QUALITY_PRESETS`) | high / medium / low | capped instances and LOD keep the frame budget; see the EF-32 budgets in ARCHITECTURE.md |
| Layout iterations | 180 (≤ 100 atoms), 60 (≤ 200), 30 (above) | the force layout converges quickly for small graphs and is a one-off precompute |

Re-run the benchmark after changing any engine hot path and update this table.
