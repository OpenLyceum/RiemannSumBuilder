# Implementation Notes — Riemann Sum Builder

## Architecture & File Map

The simulation follows the standard SceneryStack bootstrap chain (`src/main.ts` imports `src/brand.ts` → `src/splash.ts` → `src/assert.ts` → `src/init.ts` first) and registers two screens sharing `RiemannSumBuilderModel` and `RiemannSumBuilderView`:

| Screen package | Model | View | Keyboard help |
|---|---|---|---|
| `src/build/` | `BuildModel.ts` | `BuildScreenView.ts` | `BuildKeyboardHelpContent.ts` |
| `src/convergence/` | `ConvergenceModel.ts` | `ConvergenceScreenView.ts` | `ConvergenceKeyboardHelpContent.ts` |

Each screen directory also contains its `*Screen.ts` entry point (`BuildScreen.ts`, `ConvergenceScreen.ts`).

### Core & Shared Modules

- `src/RiemannSumBuilderConstants.ts`: Hoisted layout constants (`SCREEN_VIEW_MARGIN`, `PANEL_CORNER_RADIUS`, `LAYOUT` synced across the Calculus I `LessonView` sims) and math/partition constants (`MINIMUM_WIDTH = 0.01`, `MINIMUM_INTERVAL = 0.2`, `BOUND_STEP = 0.05`, `maximumPower = 7`, `maximumCount = 64`, `knotXs`, `knotRange`, `KNOT_SPACING = 0.5`, `KNOT_STEP = 0.05`, `CHALLENGE_TOLERANCES`).
- `src/RiemannSumBuilderColors.ts`: `ProfileColorProperty` definitions supporting default and Projector Mode profiles.
- `src/RiemannSumBuilderNamespace.ts`: Simulation namespace registration.
- `src/common/model/RiemannSumBuilderModel.ts`: Function `library` (formula markup, spoken `name`, `f`, `F`, `extrema`, `bounds`, `view`), natural cubic spline (`curvatures`, `spline`, `splineExtrema`, `splineAntiderivative`), summation rules (`sample`, `sum`, `uniform`, `absoluteIntegral`), convergence challenge (`neededPower`), and `RiemannSumBuilderModel` (partition editing, border-order invariants, persistent `fractions` for `random`).
- `src/common/RiemannSumBuilderView.ts`: Shared `LessonView` subclass rendering both screens—function combo box, 8-rule radio bar, count and fractional border sliders, split/merge/prev/next buttons, New random samples button, signed/total area toggle, dynamic border-handle pool (`placeBorderHandles`), zero-crossing polygon filler (`fillPiece`), log–log convergence plot (`drawConvergence`), and challenge controls.
- `src/common/LessonView.ts`: Canonical Calculus I lesson scaffold shared file-for-file with `LimitExplorer`, `MeanValueTheorem`, `RelatedRates`, and `SlopeFields` (apart from sim prefix imports). Provides `LessonView`, `Plot`, file-private `PlotHandle`, and control factories (`comboBox`, `radioButtons`, `checkbox`, `slider`, `button`, `text`, `richText`, `row`, `column`, `niceTicks`, `computed`, `format`).
- `src/common/RiemannSumBuilderScreenSummaryContent.ts`: Shared `ScreenSummaryContent` subclass used by `LessonView`.
- `src/common/RiemannSumBuilderButtonOptions.ts`, `src/common/RiemannSumBuilderPanel.ts`, `src/common/RiemannSumBuilderScreenIcons.ts`: Shared button styles, panel wrapper, and screen icons.

## Rendering & State Synchronization Details

- **Re-entrant slider guard (Build):** The Build screen maintains local view properties `countProperty` and `borderProperty` (normalized to `[0, 1]` as a fraction of `[a, b]` with dynamic `borderRangeProperty`) synced bidirectionally with `model.edges` and `model.selected`. Guards (`syncing`, `countDriving`, `borderDriving`) prevent mid-notification feedback loops when dragging sliders or editing partitions.
- **Border-handle pool (`placeBorderHandles`):** Dynamically grows or shrinks pointer-only `PlotHandle`s as interior borders are added or removed, hiding them whenever `n > 16` so handles do not crowd each other on fine partitions.
- **Zero-crossing polygon fills (`fillPiece`):** Splits trapezoid and Simpson top-edge polygons wherever `y` crosses zero so positive and negative signed areas render in `positiveFillColorProperty` and `negativeFillColorProperty` respectively.
- **Log–log error plot (`drawConvergence`):** Configures `Plot.setDomain` with `axes: false`, `x: (k) => format(2 ** k)`, and `y: (k) => "10<sup>…</sup>"`, drawing distinct line-dash styles (`dashes`) and staggered point markers for the five rules plus a draggable vertical cursor capped by `powerHandle`.

## Interactive Handles & Keyboard Navigation

| Screen | Direct pointer interaction | Keyboard interaction |
|---|---|---|
| **Build** | Click/drag on the plot (`plot.onDrag`) to select subintervals or drag nearby interior borders; drag pointer-only interior `borderHandles` (shown for `n ≤ 16`); drag bounds `a`/`b` (`boundHandles`) for named functions; drag 5 spline `knotHandles` vertically for `custom` | Tab to bounds `a`/`b` (`leftRight`, `0.25` / Shift `0.05`) or `custom` knot handles (`upDown`, `0.2` / Shift `0.05`); use Function combo box, Subintervals slider, Total area checkbox, Previous/Next/Split/Merge buttons, fractional Border slider (reads out `x`), New random samples button (when `random` is active), and 8-rule radio group |
| **Convergence** | Click/drag on the log–log plot or drag the pointer-only `powerHandle` cursor to snap `k ∈ [0, 7]` | Use Function combo box, Halve/Double buttons, and New challenge / Check buttons (`addAccessibleResponse` announces prompt & verdict) |

## Accessibility, Localization & Preferences

- **PDOM order:** `LessonView.finish()` places `[this.plot, controls, notes, resetButton]` inside an ordering container `Node` rather than setting `pdomOrder` on `ScreenView`.
- **Summaries & keyboard help:** Live screen descriptions flow through `RiemannSumBuilderScreenSummaryContent`. `BuildKeyboardHelpContent` includes `MoveDraggableItemsKeyboardHelpSection`, `SliderControlsKeyboardHelpSection`, `ComboBoxKeyboardHelpSection`, and `BasicActionsKeyboardHelpSection`; `ConvergenceKeyboardHelpContent` includes `ComboBoxKeyboardHelpSection` and `BasicActionsKeyboardHelpSection`.
- **Localization:** Dynamic locale switching via `src/i18n/StringManager.ts` and `src/i18n/strings_en.json`, `src/i18n/strings_es.json`, and `src/i18n/strings_fr.json`. Formula markup stays in `library` as mathematical notation while prose strings live in the JSON tables.
- **Preferences & query parameters:** `src/main.ts` enables Projector Mode, Interactive Highlights, and Dynamic Locale. Simulation-specific scaffolding lives in `src/preferences/RiemannSumBuilderPreferencesModel.ts`, `src/preferences/RiemannSumBuilderPreferencesNode.ts`, and `src/preferences/riemannSumBuilderQueryParameters.ts` (currently no custom preferences or public query parameters).

## Disposal & Memory Management

- `RiemannSumBuilderModel` disposes all eleven Axon properties (`fractions`, `integrand`, `method`, `interval`, `edges`, `selected`, `absolute`, `power`, `knots`, `challenge`, `verdict`) in `dispose()`.
- `Plot.clear()` disposes redrawn curve/region/point nodes; `placeBorderHandles` calls `plot.removeHandle(handle)` to dispose excess border handles; `PlotHandle.dispose()` removes and disposes its listeners. (Compliance carve-out in `AGENTS.md`: `PlotHandle` is file-private inside `LessonView.ts`.)

## Tooling & Testing

- **Runtime & stack:** Node `>=26`, TypeScript 7, Biome, Vite 8, SceneryStack 3, Knip (`npm run check:unused`), and dependency-cruiser (`npm run check:architecture`).
- **Unit & model tests (Vitest + happy-dom):**
  - `tests/setup.ts`: test environment setup.
  - `tests/partition.test.ts`: verifies all 8 summation rules (including persistent random sampling and rerolling), library antiderivatives against Simpson, exact Darboux bracketing across stationary points and `|f|` cusps, `absoluteIntegral`, bound stretching and strict border-order preservation, custom spline continuity/antiderivative/extrema, and convergence challenges.
  - `tests/memory-leak.test.ts` (with `tests/helpers/memoryLeak.ts`): verifies GC reclamation and disposal idempotency for `RiemannSumBuilderModel`, `BuildModel`, and `ConvergenceModel`.
- **Policy & architecture tests:** `tests/architecture.node-test.ts` and `tests/biome-plugins.node-test.ts` (`npm run test:architecture`).
- **Browser, soak & fuzz tests (Playwright / Vitest):**
  - `tests/browser/build-border.spec.ts` (`npm run test:browser`): Playwright verification of the fractional border slider’s keyboard path.
  - `tests/soak/headless.soak.ts` (with `tests/helpers/headlessSoak.ts`) and `tests/soak/browser.spec.ts` (`npm run test:soak`).
  - `tests/fuzz/fuzz.spec.ts` (`npm run test:fuzz`, `test:fuzz:quick`, `test:fuzz:long`).
