# Frontend — Claude Code guidance

React 18 + TypeScript + Vite + MobX. This is where almost all application work happens.

Repo-wide context (task workflow, deployment, the two codebases) is in the root `../CLAUDE.md`.

## Rules

- **Workflow rules** (repo-wide): `../project-rules.md` — loaded via the root `CLAUDE.md`.
- **Frontend code style** (TS/React/MobX): @project-rules.md

## Commands (run from `frontend/`)

```sh
npm install
npm run dev          # Vite dev server on :8080, opens browser
npm run build        # production build to dist/
npm test             # vitest run (one-shot)
npm run test:watch   # vitest watch mode
npm run check:types  # tsc --noEmit
npm run lint         # eslint (cached)
npm run lint:fix     # eslint --fix
```

Run a single test file or pattern:

```sh
npx vitest run src/stores/devices/cell.test.ts
npx vitest run -t "name of test"
```

## Mandatory verification pipeline (after any frontend code change)

Run all three from `frontend/` and fix every failure before considering the change done / opening a PR:

```sh
npm run check:types   # tsc --noEmit — must pass clean
npm run lint          # eslint — must pass clean (npm run lint:fix to autofix)
npm test              # vitest run — all tests green, with zero console warnings/errors
```

Before opening a PR (or in an explicitly requested PR review) that touches `src/**/*.css` / `*.tsx`,
also check the affected pages on the breakpoint sizes: procedure and `npm run screens` in
`../docs/breakpoints.md`. Not after every edit.

`npm test`'s default reporter hides console output from passing tests — a warning can be silently
there even when everything is green. Check with `npm test -- --reporter=verbose` (or target the
changed/new files) and grep for `Warning:`/`stderr |` before calling a test done. Common causes:
React "not wrapped in act(...)" (an async mock resolves after the test's sync body returns — fix
with `await waitFor(...)` on a real post-condition, not a bare flush, where one exists), invalid
DOM nesting in a shallow mock (e.g. a `<table>` mock missing `<tbody>`), or a ref passed to a
mocked component that isn't `forwardRef`. Fix the root cause in the test/mock; don't silence the
warning unless it's a documented, unavoidable upstream false-positive (see
`src/test/setup-components.ts` for the one existing precedent, with its reasoning in a comment).

## Dev server / connecting to a controller

`npm run dev` proxies `/mqtt`, `/auth`, `/device`, `/fwupdate`, etc. to `MQTT_BROKER_URI`
(default `http://10.200.200.1`). To point at a different controller, copy `.env.default` to `.env`
and set `MQTT_BROKER_URI`. Env vars also drive branding (`APP_NAME`, `LOGO`, …) via Vite `define`.

## Architecture

The app is a thin reactive layer over MQTT. Data flows: **MQTT ↔ services ↔ MobX stores ↔ React**.

- **`src/services/`** — the transport layer.
  - `mqtt-client.ts` wraps the `mqtt` library; a single `mqttClient` singleton is shared app-wide.
  - `rpc.ts` implements MQTT-RPC over topics (`/rpc/v1/<target>/<method>/...`). Use
    `createRpcProxy<T>(target, methodNames)` to build a typed proxy; each entry becomes an async
    method returning the RPC result. `*-proxy.ts` files (`dali-proxy`, `editor-proxy`,
    `history-proxy`, `device-manager-proxy`, …) are these proxies. Re-exported from `services/index.ts`.
- **`src/stores/`** — MobX stores, the source of truth. Most are exported as **singletons** from the
  store's `index.ts` (e.g. `devicesStore`, `authStore`, `dashboardsStore`, `uiStore`). Stores own
  domain state and call the service proxies. Components observe stores via `mobx-react-lite`
  (`observer(...)`).
- **`src/main.tsx`** — bootstrap. Waits for `authStore.isAuthenticated`, then connects `mqttClient`,
  subscribes rules logs, loads dashboards. Uses MobX `when`/`autorun`/`runInAction` to wire reactions.
- **`src/router/`** — `react-router-dom` `createHashRouter`. Routes are lazy-loaded in `routes.tsx`;
  `middlewares/` holds route guards (`authGuard`, `homeRedirect`). `legacy-redirects.ts` maps old
  AngularJS-era URLs to new ones.
- **`src/pages/`** — route-level pages (dashboards, devices, history, rules, settings, login,
  integrations). **`src/components/`** — reusable components specific to this app. **`src/layouts/`** —
  app/default/page shells.
- **`@wirenboard/ui-kit`** — basic UI components (`Button`, `Dialog`, `Table`, …), icons (`@wirenboard/ui-kit/icons`),
  global styles, themes and the font ([Storybook](https://wirenboard.github.io/ui-kit/)). Don't add local copies: a missing
  or broken component is fixed in the package. The exception is `src/components/form-field`: the package doesn't export
  a wrapper for a custom input. `UiKitProvider` is set up in `src/layouts/app`; `Navigation` and the layouts
  are thin wrappers connecting the package to the stores. A separate `createRoot` doesn't inherit the provider — see
  `with-ui-kit.js` in the json-editor. The package has its own UI strings for `en` and `ru`; another language passes them
  in `uiKitTranslations`. In tests they are the real English texts, not translation keys.
- **`src/i18n/`** — i18next; translations in `src/i18n/locales/{en,ru}.json`. Each language is
  described once in `src/i18n/languages/<code>.ts` (label, translations, date/chart/json-editor/code-editor
  locales, date format); code reads it via `languages` / `getLanguage()` from `@/i18n/languages`,
  never `i18n.language === 'ru'`. The `LANGUAGES` env var (`.env.default`: `en,ru`) picks the languages
  bundled into a build (`vite-plugin-languages.mts`); tests always use `.env.default`. Initial language:
  stored choice, else the first browser-preferred bundled one, else `en` (or the first bundled).
- **Themes** — `Theme` enum in `src/stores/ui/types.ts`, stylesheets in `@wirenboard/ui-kit`.
  The `THEMES` env var (`.env.default`: `light,dark,system,bootstrap`) picks the themes bundled into a
  build (`vite-plugin-themes.mts`; `system` brings in the light and dark stylesheets); tests always use
  `.env.default`. Code reads them via `themes` from `@/stores/ui`. Initial theme: stored choice if
  bundled, else `light` (or the first bundled). With a single theme the theme setting is hidden.

Path alias: `@/` → `src/` (configured in `tsconfig.json`, `vite.config.mts`, `vitest.config.mts`).

## Conventions

- TypeScript `strict` is **off** (`strictNullChecks`/`noImplicitAny` disabled) — match the loose
  style already in files; don't introduce strict-only assumptions.
- Lint config is `@wirenboard/eslint` (base + react) in `eslint.config.mjs`.
- Tests load `@wirenboard/ui-kit` and `date-fns` prebundled (`vite-plugin-test-deps-bundle.mts`): file by file they take
  seconds in every test file.
- Tests: vitest with `globals: true` (no need to import `describe`/`it`/`vi`), happy-dom,
  `@testing-library/react`. Setup file `src/test/setup-components.ts`. Co-locate tests as
  `*.test.ts(x)` next to the code. A test must not print console warnings/errors — see the
  verification pipeline above for how to check and the common causes/fixes.
- Responsive layout: widths come from `@wirenboard/ui-kit` (`MAX_MOBILE_WIDTH`,
  `--max-mobile-width`, `--min-tablet-width` etc.), never numbers in `@media` or `useMediaQuery`. Modes, rationale and the sizes to check UI
  changes on before a PR: `../docs/breakpoints.md`.
- Device/control modeling lives in `src/stores/devices/` (`Cell`, `Device`, cell-type maps). MQTT
  device/control conventions follow https://github.com/wirenboard/conventions.

## Deploy

- `make install` rsyncs the production build (`dist/`) to `/var/www`.
- A custom left-nav menu can be supplied as JSON in `/etc/wb-homeui/custom-menu`
  (structure documented in the root `README.md`).
