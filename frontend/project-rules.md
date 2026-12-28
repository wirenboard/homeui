# Frontend Project Rules — code style (TS / React / MobX)

Code-style rules for `frontend/`. The repo-wide **agent workflow rules** live in the root
`../project-rules.md` (loaded via the root `CLAUDE.md`) — they are not repeated here. The
`code-review-orchestrator` skill reads this file for frontend changes.

> **Loose by design.** TypeScript `strict` is **off** (no `strictNullChecks` /
> `noImplicitAny`) and the existing code is intentionally loose. The rules below are
> **preferences for new/changed code**, not a mandate to refactor untouched files. Match
> the surrounding style first.

## Code Style & Notes

- **UI checked on the breakpoint sizes** — a change to `src/**/*.css` / `*.tsx` is checked on the
  sizes from `../docs/breakpoints.md` before the PR (procedure there, `npm run screens`). In a review,
  flag a UI change that has no such check.
- **Comment only unclear scenarios** — don't write comments that restate what the code does;
  concise, well-chosen naming of constants/functions/variables should already make that clear.
  Write a comment only for the WHY when it's genuinely non-obvious: a hidden constraint, a
  subtle invariant, a workaround for a specific bug, behavior that would surprise a reader.
- **Types live in `types.ts`** — each component / store / page-feature directory keeps **all** its
  `interface` / `type` / `enum` declarations in a co-located `types.ts`, imported via `./types`
  (the established pattern across the codebase). This includes component `*Props` and types used
  only within the directory — not just exported ones. Public types are re-exported from the
  directory's `index.ts` (`export type { Foo } from './types'`). Don't declare types inline in
  `.tsx` or store files.
- **Enums / unions over bare literals** — when a value has a small, fixed set of options
  (status, kind, mode, action), model it with a TS `enum` or a string-literal union type
  rather than loose `string` / `number` literals scattered across the code.
- **Typed shapes over loose objects when the shape is known** — if you know the keys and
  types, declare an `interface` / `type` and use it, instead of `Record<string, any>` or
  untyped object soup. Soft rule given the loose baseline; apply where it documents intent
  (props, store state, RPC payloads).
- **Test descriptions on non-trivial tests** — vitest `describe`/`it` titles should state
  the scenario (what's set up, what's exercised, what's expected). Trivial one-liners
  (single assertion against a pure function) don't need it; anything with multi-step setup
  or non-obvious expectations does. Co-locate tests as `*.test.ts(x)`.
- **Tests must be warning-free** — a test must print zero console warnings/errors (e.g. React
  "not wrapped in act(...)", invalid DOM nesting in a shallow mock, a ref passed to a
  non-`forwardRef` mock), not just pass its assertions. `npm test`'s default reporter hides
  this output even when everything is green — see the verification pipeline in `CLAUDE.md`
  for how to check and fix. Don't silence the warning; fix the root cause.
- **Icons only through `Icon`** — icons from `@wirenboard/ui-kit/icons` are rendered only via
  `<Icon icon={…} />` from `@wirenboard/ui-kit` (components with an icon prop, like `Button` or
  `Alert`, take the icon component and render `Icon` themselves; `Button` picks 14 px with a label and 18 px for a bordered icon-only button). The size comes from the
  `IconSize` scale (14 / 18 / 24, default 18; 12 only for glyphs inside small controls such as the switch knob) and is never set in CSS — no `.foo svg { width }`,
  no `width`/`height` on an icon class; CSS on an icon is for colour, margins and animation only.
  Spinners/loaders are the exception and keep their own sizes.
- **No comments in CSS** — never write comments in `.css` files.
- **Class member ordering** — within a class, order members as:
  1. `constructor` and other dunder-like setup (`makeAutoObservable`, etc.).
  2. Public observables, `@computed` getters, and actions — the store's external API.
  3. Private internal helpers (typically `_`-prefixed).

  Order by relevance / call sequence within each group, not alphabetically.
