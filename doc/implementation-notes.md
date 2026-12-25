# Riemann Sum Builder — Implementation Notes

How the two screens share one model and lesson view, keep partition sliders loop-free, and gate
exact integrals behind a student prediction. Formulas, rules and defaults are in
[model.md](./model.md).

## Architecture

| Folder | Screen | Model | View |
|---|---|---|---|
| `src/build/` | Build | `BuildModel` (`RiemannSumBuilderModel("build")`) | `BuildScreenView` → `RiemannSumBuilderView` |
| `src/convergence/` | Convergence | `ConvergenceModel` (`RiemannSumBuilderModel("convergence")`) | `ConvergenceScreenView` → `RiemannSumBuilderView` |

- `src/common/model/RiemannSumBuilderModel.ts`: integrand `library` (formula markup,
  `f`, `F`, `extrema`, `bounds`, `view`), tridiagonal natural cubic spline (`curvatures`, `spline`,
  `splineExtrema`, `splineAntiderivative`), summation rules (`sample`, `sum`, `uniform`,
  `absoluteIntegral`), challenge solver (`neededPower`), `Prediction` and progressive `reached`
  power tracker.
- `src/common/RiemannSumBuilderView.ts`: shared `LessonView` subclass building both screens —
  function combo box, 8-rule radio bar, count and normalized `[0, 1]` border sliders,
  Split/Merge/Previous/Next and New random samples buttons, `GatedNode` sums readout, pooled
  `borderHandles`, zero-crossing polygon fills (`fillPiece`) and log–log plot (`drawConvergence`).
- `src/common/LessonView.ts`, `GatedNode.ts` and `model/Prediction.ts`: shared Calculus I lesson
  scaffold, evidence gate and commitment helper kept in sync with `LimitExplorer`,
  `MeanValueTheorem`, `RelatedRates` and `SlopeFields`.

## Key design decisions

- **Exact `extrema` per integrand (including splines).** Sampling a subinterval could miss a narrow
  interior peak or a zero where `|f|` has a cusp, breaking `Lower ≤ Exact ≤ Upper`. Each library
  entry declares its stationary points and zeros explicitly, and `splineExtrema` solves the
  piecewise quadratic `S′(x) = 0` analytically and bisects sign changes of `S(x)` whenever the 5
  custom knots move.
- **Predict-then-reveal on Build (`Prediction` + `GatedNode`) and progressive `reached` on
  Convergence.** Build hides the exact integral, error and comparison rule readouts (on screen and
  in the PDOM, including the screen summary) until the student predicts `over` / `exact` / `under`;
  changing `integrand`, `method`, `interval`, `absolute`, `knots` or `fractions` re-arms the
  prediction, while changing `n` or moving interior borders leaves it open.
  The model's `judged` snapshot keeps the `n`, sum and integral the prediction was judged against,
  and the feedback quotes those, because the live sum and even the right answer change with `n`.
  Convergence tracks
  `reached` (the largest `k` visited since the function changed) so error curves are revealed step
  by step rather than giving away the asymptotic slope at `k = 0`.
- **Re-entrancy guards on bidirectional Build sliders.** `countProperty` and the normalized
  `[0, 1]` `borderProperty` (with dynamic `borderRangeProperty`) both read and write `model.edges`
  and `model.selected`; boolean guards (`syncing`, `countDriving`, `borderDriving`) prevent
  feedback loops during drag notifications.
- **Pooled interior border handles hidden above `n = 16`.** `placeBorderHandles` reuses
  pointer-only `PlotHandle` instances (disposing extras via `plot.removeHandle`) and hides them
  when `n > 16` so handles remain clickable; keyboard users edit any border via Previous/Next and
  the fractional Border slider.

## Query parameters and preferences

Declared and documented in `src/preferences/riemannSumBuilderQueryParameters.ts`.

| Parameter | Type (default) | Effect |
|---|---|---|
| `predictFirst` | boolean (`true`) | Live preference (Preferences → Simulation, `predictFirstProperty`). Off: Build shows the exact integral, errors and comparison sums without asking for a prediction (the prediction row and feedback hide), and Convergence draws every error curve out to `maximumPower` instead of only to `reached`. `RiemannSumBuilderView` ORs it into the `GatedNode`'s revealed Property and passes it to `drawConvergence`. |
| `rule` | string (`left`), one of `methods` | Startup only: the rule Build opens on and Reset All restores. `BuildScreen` passes it to `BuildModel`, which seeds `model.method`. It is not a preference because the rule bar already changes it live. |

Example: `?rule=midpoint&predictFirst=false`.

## Rendering

- `fillPiece` splits trapezoid and Simpson top edges at `y = 0` crossings so positive and negative
  areas receive `positiveFillColorProperty` and `negativeFillColorProperty` without bleeding across
  the axis; Simpson panels draw the exact quadratic Lagrange arc through `(x_i, x_mid, x_{i+1})`.
- `drawConvergence` configures `Plot.setDomain` with custom `2^k` and `10^…` tick formatters,
  staggered markers and distinct dash patterns so overlapping second-order rules (`midpoint`,
  `trapezoid`) remain distinguishable.

## Accessibility

- `RiemannSumBuilderScreenSummaryContent` announces the integrand, `[a, b]`, active rule, partition
  size, the rule's sum and (once unlocked) exact integral and error; `GatedNode` holds gated values out of both
  PDOM and summary before commitment. Spoken function names are strings (`lesson.functionNames`).
- Announced: the feedback after every prediction, the new `n` and errors after Halve and Double, and
  a dragged handle's value once it has rested for 500 ms (`HandleOptions.response`).
- Keyboard paths: `a`, `b` bound handles (`0.25`, Shift `0.05`), custom spline knots (`0.2`, Shift
  `0.05`), fractional Border slider with Previous/Next subinterval buttons on Build; Halve/Double
  and Check/New challenge (with `addAccessibleResponse` prompts and verdicts) on Convergence.

## Testing

- `tests/partition.test.ts` — all 8 rules, persistent random fractions and rerolling, library and
  spline antiderivatives against Simpson, exact Darboux bracketing across peaks and `|f|` cusps,
  `absoluteIntegral`, border-order invariants under bound rescaling, the `judged`
  snapshot, `reached`, first-order Convergence intervals, `borderNear`, π snapping and
  `neededPower` challenges.
- `tests/prediction.test.ts` — shared `Prediction` commit, snapshot grading, re-arming and
  disposal.
- `tests/preferences.test.ts` — query-parameter defaults, `predictFirstProperty` reset, and the
  `rule` start-up rule surviving Reset All.
- `tests/memory-leak.test.ts` — WeakRef/GC disposal for `RiemannSumBuilderModel`, `BuildModel` and
  `ConvergenceModel`.
- `tests/browser/build-border.spec.ts` (`npm run test:browser`) — Playwright test of the normalized
  border slider's keyboard path.
- `tests/browser/feedback.spec.ts` — announcements, feedback after `n` changes, spoken values,
  pointer picking and dragging on the graph, and the rule bar's width in each language.
