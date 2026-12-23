# Accessibility

Element Forge targets WCAG 2.1 AA on the main flows.

## Automated checks

- `src/test/accessibility.test.tsx` runs **axe-core** over the rendered app and
  fails on any serious or critical violation.
- `color-contrast` is disabled there because jsdom has no layout engine - it is
  covered by the manual contrast table below.
- Every interactive widget has role/name tests in its own test file
  (periodic table, workbench, result browser, compare table, ...).

## Contrast (WCAG AA needs 4.5:1 for normal text)

| Foreground | Background | Ratio |
| --- | --- | ---: |
| slate-900 `#0f172a` | slate-100 `#f1f5f9` | 16.30 |
| slate-500 `#64748b` | white `#ffffff` | 4.76 |
| slate-600 `#475569` | white `#ffffff` | 7.58 |
| sky-700 `#0369a1` | white `#ffffff` | 5.93 |
| amber-700 `#b45309` | amber-50 `#fffbeb` | 4.84 |
| rose-700 `#be123c` | rose-50 `#fff1f2` | 5.72 |
| emerald-700 `#047857` | emerald-50 `#ecfdf5` | 5.21 |
| slate-400 `#94a3b8` | slate-950 `#020617` (3D stages) | 7.87 |
| slate-200 `#e2e8f0` | slate-950 `#020617` (3D stages) | 16.36 |

The smallest text is 11px; the palette values are the nominal Tailwind
colours, so ratios are approximate to within a few percent.

## Manual keyboard walkthrough

| Step | Keys | Expected |
| --- | --- | --- |
| 1 | `Tab` from the top | "Skip to main content" appears and jumps to `main` |
| 2 | `Tab` | ♥ Donate → opens the donation dialog on `Enter` (`Esc` closes it) |
| 3 | `Tab` | Periodic-table tiles; `Space` picks a tile, arrow keys move, `Enter` drops it into the workbench, `Esc` cancels |
| 4 | `Tab` to the workbench chips | Chip focuses; its mass tooltip appears on focus |
| 5 | `Tab` to the conditions | Number inputs and selects are reachable and labelled |
| 6 | `Tab` to the preview modes | `Enter`/`Space` switches modes |
| 7 | Browser mode | `Tab` into the result list, `↑`/`↓` moves the selection, the 3D scene follows |
| 8 | Compare mode | Pin buttons, `←`/`→` reorder, `×` removes |
| 9 | Export / History | All actions are ordinary buttons in tab order |

Focus is always visible: a global `:focus-visible` outline is enforced even
where a component sets `outline-none`.

## Colour is never the only channel

- The colour-blind-safe palette (3D + legend) uses the Tol bright set, which is
  designed for deuteranopia / protanopia / tritanopia. Check it with a CVD
  simulator (e.g. the Firefox accessibility inspector or Coblis) if you change it.
- Gauges, heatmap cells, best/worst markers and diff directions all carry text
  (numbers, `best`/`worst`, `▲`/`▼`, "(limiting)").
- The reaction-progress chart labels every axis value.
- Hazard, warning and donation severities use labels, not just tints.

## Reduced motion

`@media (prefers-reduced-motion: reduce)` is honoured globally (CSS) and in the
animated viewers (formation, reaction progress, gauges): animations are
short-circuited and the static final state is shown. The structure preview
switches to the 2D SVG view.

## Known limits

- 3D scenes need WebGL; without it the app uses the 2D SVG fallback, and every
  canvas view has a DOM text alternative.
- Canvas content itself is not exposed to screen readers - the DOM mirrors
  (legend, metric list, tables) carry the same information.
