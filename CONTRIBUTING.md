# Contributing to Element Forge

Thanks for helping! This project is a non-commercial research tool; contributions
are welcome under the repository license.

## Setup

```bash
npm install
npm run dev
```

## Workflow

1. Pick an issue from the [Element Forge Roadmap board](https://github.com/users/cegcuserbhupesh/projects/6)
   or the milestone list in [ROADMAP.md](ROADMAP.md).
2. Create a branch: `feat/<task-id>-short-name` (e.g. `feat/ef-07-periodic-grid`).
3. Make the change, keep the engine pure and deterministic.
4. Add or update tests (`npm run test`).
5. Run `npm run lint` and `npm run build` before opening a PR.
6. Open a PR referencing the issue (`Closes #12`).

## Commit style

Conventional commits, short and imperative:

```
feat(engine): classify bond type from electronegativity

- ionic when ΔEN >= 1.7 and a metal is present
- metallic when both atoms are metals
```

## Code rules

- `src/engine` must stay pure: no DOM, no randomness without an explicit seed.
- Every numeric output carries confidence + source (see `docs/METHODOLOGY.md`).
- No hard caps on user input; enforce limits with batching, virtualization and
  clear UI feedback instead.
- Keep bundle budget in mind: heavy 3D code stays lazy-loaded.

## Reporting issues

Use the issue templates. For bugs, include: what you did, what you expected, what
happened, browser/OS, and (if possible) the exported run JSON.
