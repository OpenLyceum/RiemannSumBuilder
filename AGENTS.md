# AGENTS.md — Riemann Sum Builder

Sim-specific context for AI assistants. General SceneryStack guidance: [OpenLyceum/.github/AGENTS.md](https://github.com/OpenLyceum/.github/blob/main/AGENTS.md).

## Project

Riemann Sum Builder (`riemann-sum-builder`) teaches definite integrals as limits of sums.

- **Build:** pick an integrand from the function list, drag the bounds a and b, and choose a rule from the rule bar. The rules are Left, Right, Midpoint, Random, Trapezoid, Simpson, and Upper/Lower (Darboux) sums. Random samples each subinterval at a stored fraction of its width (`model.fractions`, one per possible subinterval, so border drags move samples rather than reroll them); "New random samples" (shown only for that rule) and Reset All reroll them. It stays off the Convergence screen. Set n equal subintervals with the slider, or split, merge and move single borders. "Total area" sums |f| instead of f. The custom curve is a natural cubic spline whose five knots are dragged on the graph.
- **Convergence:** log–log error against n = 2^k for the five estimate rules, the observed order log₂(e_{n/2}/e_n), and a "fewest subintervals" challenge. It opens on eˣ, because Simpson's rule is exact for x².

## Key files

| File | Purpose |
|---|---|
| `src/common/model/RiemannSumBuilderModel.ts` | Function `library` (formula markup, f, antiderivative F, default bounds, drag window), the rules (`sum`, `sample`), `absoluteIntegral`, spline and its antiderivative, partition editing, bounds, challenge |
| `src/common/RiemannSumBuilderView.ts` | Both screens: control panel, rule bar, sums readout, partition and log–log drawing, plot handles |
| `src/common/LessonView.ts` | **Canonical Calculus I scaffold.** It is shared file-for-file with LimitExplorer, MeanValueTheorem and RelatedRates, with only the sim prefix changed. It holds the plot, `PlotHandle`, the control factories (`comboBox`, `radioButtons`, `checkbox`, `slider`, `richText`), `niceTicks` and the layout. Edit it here and copy it to the other three sims. |
| `src/i18n/strings_*.json` | en/fr/es strings; formula markup stays in the library because it is notation, not prose |
| `tests/partition.test.ts` | Rule values, antiderivatives against Simpson, Darboux bracketing, \|f\| integration, bounds and partition edits, challenge |
| `tests/browser/build-border.spec.ts` | Keyboard path of the border slider, which runs over [0, 1] as a fraction of [a, b] |

## Predict, then reveal

Build asks whether the chosen rule's sum will be too big, exact or too small. The exact integral, the error and the other rules' sums wait behind the gate, and the description holds them back too. A new function, rule, interval, curve or random sample asks again; a new n does not, so the feedback quotes the numbers saved in `model.judged` when the student committed. Convergence draws each error curve only out to the largest n the student has reached (`model.reached`).

The `predictFirst` query parameter / Preferences → Simulation checkbox (default on) turns both gates off for demonstrations; `rule` picks the rule Build opens on. Both are documented in `src/preferences/riemannSumBuilderQueryParameters.ts` and [`doc/implementation-notes.md`](doc/implementation-notes.md).

`src/common/model/Prediction.ts` (the commitment and its verdict, judged when made; listed properties re-arm it) and `src/common/GatedNode.ts` (hides the evidence, on screen and in the PDOM, behind a dashed placeholder of the same size) are shared by the math sims. Keep the copies identical apart from the Colors import, and copy a fix to every sim that has them.

## Compliance carve-outs

None. This sim follows the template, the compliance audit and the skill probes without approved deviations.

## Testing

`tests/partition.test.ts` covers all eight rules, Darboux bracketing, custom splines, challenges, convergence intervals and the judged prediction; `tests/prediction.test.ts` covers `Prediction`; `tests/browser/build-border.spec.ts` covers the border slider keyboard path; `tests/browser/feedback.spec.ts` covers feedback, announcements, pointer picking and layout in each language; `tests/memory-leak.test.ts` covers disposal. Details in [`doc/implementation-notes.md`](doc/implementation-notes.md).

## Accessibility

Follow [Baton/ACCESSIBILITY.md](https://github.com/OpenLyceum/Baton/blob/main/ACCESSIBILITY.md): PDOM names, per-screen `*ScreenSummaryContent`, and keyboard-help content. Document any intentional deviations under Compliance carve-outs.
