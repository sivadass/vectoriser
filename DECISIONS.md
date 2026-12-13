# Decisions

Deviations from, and clarifications of, `browser-image-tracer-requirements` v1.2, with reasons.

## Libraries
- **`zod`** (runtime validation of localStorage data) is listed in the spec (§7.2) and used in `src/state/persistence.ts`.
- **No other libraries were added** beyond §2. `rollup-plugin-license` was *not* used: the build is Vite 8 (Rolldown), and
  `scripts/licenses.mjs` generates `src/generated/licenses.json` from the production dependency tree instead (runs before dev/build/test/lint).

## CleanPlate
- **Type shim (`src/cleanplate-shim.d.ts`).** CleanPlate `1.0.0-beta.9` ships `dist/index.d.ts` as `export {…} from "./index.js"`,
  which TypeScript resolves back to itself, so every component is typed `any` (this would violate the "no `any`" rule). The shim re-points
  the module's exports at the per-component declaration files that ship in the same package. CleanPlate itself is not patched or forked.
  Remove the shim once upstream fixes `dist/index.d.ts`.
- **`AppShell` sidebar.** AppShell's `sidebar` prop is a `MenuList` navigation rail (hidden < 1024 px), not a settings panel. We use
  `AppShell` for `header` + `footer` + content and render the settings panel as our own `<aside>` (layout CSS module, tokens only),
  with a `Drawer` below 768 px as the spec requires.
- **Header.** `Header` requires `menuItems`; we pass `[]` and `showCenterMenu={false}` and use `headerLeft` / `headerRight` slots.
- **`RangeField`** (`src/components/ui/RangeField.tsx`) has no app-specific imports, so it **can be contributed upstream to CleanPlate**
  (open question 4 in the spec). Commit semantics use the native `change` event: it fires once on release (mouse/touch) and once per key press.
- Material Symbols is self-hosted via the `material-symbols` package (`outlined.css`); CleanPlate's CSS itself makes no external requests.
  The full variable font is ~3.6 MB (lazy, `font-display: block` from the package); a subset font would improve first-load size and is a good follow-up.
- Layer swatches are `<svg><rect fill=…/></svg>` so no `style` prop is needed outside `src/components/preview/*`.

## Redux / undo
- **Live slider previews live in a separate, non-undoable `draft` slice** (fallback explicitly allowed by §6.3). With `redux-undo`'s `filter`,
  a filtered action updates `present` but leaves `_latestUnfiltered` stale, so the following commit pushes the *end-of-drag* state into `past`
  and undo would restore the value the user just chose. `draft.overrides` is merged over `document.present.settings` by `selectEffectiveSettings`,
  is traced live, and is cleared when the commit (`settingChanged`) lands.
- **`ignoreInitialState` is not set.** In `redux-undo` it prevents undoing back to the initial state, which contradicts acceptance criterion 7.
- **`groupByFieldWithin(500)` does not exist** in `redux-undo`; `createGroupBy` in `src/state/history.ts` implements it (same field, 500 ms window).
- `settingChanged` with an unchanged value is a no-op so it never creates an empty history entry.
- **Image bytes are sent to the worker once** (`setImage`, transferred copy of the trace-size RGBA) and trace requests reference `imageKey`,
  instead of transferring an `ImageBitmap` on every request (§8.1). Same isolation guarantees, far less copying while a slider is dragged.
- The store has an extra `draft` slice compared to §6.1; the `trace` slice also carries `compat` and `scaledTo` for the badges.

## Persistence
- **Settings and history are written together** (500 ms debounce) rather than at 500 ms / 1000 ms. Separate timers allowed a reload between the
  two writes to restore a present state that disagreed with its undo stack. All pending writes are also flushed on `pagehide` / `visibilitychange`.
- The saved image is the **trace-size** image encoded as WebP (quality 0.92, lossy). A restored image therefore traces very slightly differently
  from the original file. `originalWidth/Height` are persisted, so exports keep the original dimensions.
- `fetch()` is not used to decode the saved data URL: the CSP's `connect-src` is `'self'` only. It is decoded with `atob`.

## Tracing / Inkscape parity
- **Potrace WASM output.** `esm-potrace-wasm` (v0.5.1) returns path data in Potrace's native units (0.1 px, y up). The adapter calls it with
  `pathonly: true, extractcolors: false` on a black-on-white mask per layer; `svgBuilder` wraps each layer in one `matrix()` that maps to the
  original image size and SVGO bakes it into the path.
- `turnpolicy` enum follows Potrace's `potrace.h`: black 0, white 1, left 2, right 3, minority 4, majority 5, random 6.
- **Colour quantization single scan (FR-12).** Palette entries are ranked dark→light and odd ranks are foreground (Inkscape's own index order is
  an implementation detail of its quantizer, so a deterministic luminance order is used).
- **Brightness steps.** Band *b* covers `Y ∈ [b·256/N, (b+1)·256/N)`; layer grey is the band centre. Stacked mask = own band + all darker bands.
- **Remove background** drops the lightest layer (index 0), which for stacked scans is the full-image rectangle.
- **Edge detection.** Simplified Canny exactly as specified; edge pixels are traced as 1-px-wide shapes (no dilation).
- **Hidden layers** are removed from the cached SVG text by layer id at preview/export time, so toggling visibility never re-traces
  (cache key excludes `hiddenLayerIds`).
- **Compatibility mode (FR-82).** The `potrace` npm port needs Jimp/canvas image loaders and does not run in a worker, so the fallback is a small
  in-house pixel-boundary contour tracer (`src/engine/contours.ts`) that emits Potrace-compatible path data. Output is polygonal (no curve fitting)
  and is flagged with the "Compatibility mode" badge. It only runs where `WebAssembly` is missing; it is unit-tested but not exercised in e2e.

## Tooling
- Vite 8 / TypeScript 6 / Vitest 5 are the current majors at build time. `esm-potrace-wasm` contains Node-only branches
  (`require("node:fs")`, `module.exports`); `potraceBrowserShim` in `vite.config.ts` neutralises them for the production/worker build so the build is warning-free.
- E2E runs against `vite build --mode test && vite preview`; `--mode test` only exposes `window.__store` for assertions.
- Set `PW_CHROMIUM=/path/to/chromium` to run Playwright against a preinstalled browser.
