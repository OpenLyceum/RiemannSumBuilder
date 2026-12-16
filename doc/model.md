# Model — Riemann Sum Builder

Riemann Sum Builder models definite integrals as limits of partition sums across two screens: **Build** (non-uniform and uniform partitions, eight summation rules, signed vs. total area, and a custom spline integrand) and **Convergence** (log–log error scaling for \(n = 2^k\) subintervals and a convergence challenge).

---

## Integrand Library

| Key | Formula \(f(x)\) | Antiderivative \(F(x)\) | Default \([a, b]\) | Drag window | Stored critical points & zeros (`extrema`) |
|---|---|---|---|---|---|
| `square` (Build default) | \(x^2\) | \(x^3 / 3\) | \([0, 2]\) | \([-0.5, 2.5]\) | \(0\) |
| `line` | \(x - 1\) | \(x^2/2 - x\) | \([0, 2]\) | \([-0.5, 2.5]\) | \(1\) |
| `arch` | \(2x - x^2\) | \(x^2 - x^3/3\) | \([0, 2]\) | \([-0.5, 2.5]\) | \(0, 1, 2\) |
| `sine` | \(\sin x\) | \(-\cos x\) | \([0, \pi]\) | \([-0.5, 6.5]\) | \(0, \pi/2, \pi, 3\pi/2, 2\pi\) |
| `exp` (Convergence default) | \(e^x\) | \(e^x\) | \([0, 2]\) | \([-1, 2.5]\) | none |
| `reciprocal` | \(1/x\) | \(\ln x\) | \([1, 4]\) | \([0.25, 4.5]\) | none |
| `root` | \(\sqrt{x}\) | \(\tfrac{2}{3}x^{3/2}\) | \([0, 4]\) | \([0, 4.5]\) | \(0\) |
| `cubic` | \(x^3 - 3x\) | \(x^4/4 - \tfrac{3}{2}x^2\) | \([-1, 2]\) | \([-2.2, 2.4]\) | \(-\sqrt{3}, -1, 0, 1, \sqrt{3}\) |
| `custom` (Build only) | Natural cubic spline through 5 knots | Exact piecewise quartic (`splineAntiderivative`) | \([0, 2]\) (fixed) | \([0, 2]\) | Analytic stationary points & bisected zeros (`splineExtrema`) |

- **Custom natural cubic spline:** Interpolates five knots at \(x \in \{0, 0.5, 1, 1.5, 2\}\) (`KNOT_SPACING = 0.5`, default heights `[1, 2.5, 0.5, -0.5, 2]`, draggable over `[-1.2, 4.3]` in steps of `0.05`) with zero second derivative at both ends, solved via tridiagonal elimination (`curvatures`). Its exact antiderivative and exact extrema/zeros are recomputed directly from the spline coefficients.

---

## Summation Rules & Exact Integrals

Given a partition \(a = x_0 < x_1 < \dots < x_n = b\) with widths \(\Delta x_i = x_{i+1} - x_i\), **Build** offers eight rules (`methods`):

| Rule | Contribution on \([x_i, x_{i+1}]\) | Typical convergence order (uniform \(n\)) | On Convergence screen? |
|---|---|---|---|
| **Left** (`left`, default) | \(f(x_i)\,\Delta x_i\) | \(O(n^{-1})\) | Yes |
| **Right** (`right`) | \(f(x_{i+1})\,\Delta x_i\) | \(O(n^{-1})\) | Yes |
| **Midpoint** (`midpoint`) | \(f\!\left(\tfrac{x_i + x_{i+1}}{2}\right)\Delta x_i\) | \(O(n^{-2})\) | Yes |
| **Random** (`random`) | \(f(x_i + u_i \Delta x_i)\,\Delta x_i\), \(u_i \in [0, 1)\) | \(O(n^{-1})\) (stochastic) | No |
| **Trapezoid** (`trapezoid`) | \(\tfrac{1}{2}\bigl(f(x_i) + f(x_{i+1})\bigr)\Delta x_i\) | \(O(n^{-2})\) | Yes |
| **Simpson** (`simpson`) | \(\tfrac{1}{6}\bigl(f(x_i) + 4f(\tfrac{x_i + x_{i+1}}{2}) + f(x_{i+1})\bigr)\Delta x_i\) | \(O(n^{-4})\) | Yes |
| **Upper** (`upper`, Darboux) | \(\bigl(\max_{x \in [x_i, x_{i+1}]} f(x)\bigr)\Delta x_i\) | Upper bound (\(\ge \int f\)) | No |
| **Lower** (`lower`, Darboux) | \(\bigl(\min_{x \in [x_i, x_{i+1}]} f(x)\bigr)\Delta x_i\) | Lower bound (\(\le \int f\)) | No |

- **Persistent random sampling:** The `random` rule stores \(64\) sample fractions \(u_i \in [0, 1)\) (`fractions`), one per possible subinterval, so dragging partition borders shifts sample points smoothly inside their subintervals rather than rerolling them. Pressing **New random samples** (shown only when `random` is selected) or **Reset All** generates fresh fractions.
- **Exact Darboux extrema:** Upper and lower sums evaluate \(f\) at the subinterval endpoints together with every stationary point and zero from `model.extrema` inside \([x_i, x_{i+1}]\), guaranteeing exact bracketing \(\text{Lower} \le \text{Exact} \le \text{Upper}\) for every library function and custom spline—even when integrating \(|f|\) (since zeros of \(f\) are cusps of \(|f|\)).
- **Signed integral vs. total area (`absolute`):** When **Total area** is unchecked, the exact value is \(F(b) - F(a)\) and positive/negative contributions cancel. When checked, all sums evaluate \(|f|\) and the exact value \(\int_a^b |f(x)|\,dx\) is computed by splitting \([a, b]\) at every sign change of \(f\) (scanned across \(512\) intervals and refined by \(60\)-step bisection) and summing \(|F(r_{k+1}) - F(r_k)|\).

---

## Screen Models

### 1. Build (`Partition Construction & Rule Comparison`)

- **Bounds \([a, b]\):** Draggable within each named function’s drag window, snapped to `0.05` and kept at least `0.2` apart (`MINIMUM_INTERVAL = 0.2`). Moving \(a\) or \(b\) proportionally rescales all interior partition borders while preserving their order.
- **Uniform & non-uniform partitions:** Setting \(n \in [1, 64]\) (`maximumCount = 64`, default `4`) creates \(n\) equal subintervals. Selecting a subinterval enables **Split** (bisects the selected subinterval while \(n < 64\) and width \(\ge 2\,\text{borderSpacing}\)), **Merge** (removes an interior border while \(n > 1\)), and moving any interior border within `borderRange`, which enforces a minimum spacing \(\min(0.01, (b - a)/(2n))\) so borders never cross or invert order.
- **Visual representation:** Positive regions and negative regions are shaded in distinct fills (split cleanly at zero crossings for trapezoid and Simpson pieces). Simpson pieces draw the quadratic Lagrange interpolant through the endpoints and midpoint of each subinterval.

### 2. Convergence (`Error Scaling & Fewest-Subintervals Challenge`)

- Opens on \(f(x) = e^x\) (because Simpson’s rule is exact on \(x^2\)) and evaluates the five estimate rules (`left`, `right`, `midpoint`, `trapezoid`, `simpson`) over uniform partitions with \(n = 2^k\) for \(k \in \{0, 1, \dots, 7\}\) (\(n = 1\) to \(128\), `maximumPower = 7`).
- Plots \(\log_{10} |S_n - I|\) against \(k = \log_2 n\) (errors below \(10^{-15}\) are floored as floating-point roundoff). For \(k > 0\), displays the observed convergence order \(\log_2(e_{n/2} / e_n)\) whenever both errors exceed \(10^{-12}\).
- **Fewest-subintervals challenge (`newChallenge`, `checkChallenge`):** Picks a random named integrand, one of the five convergence rules, and a tolerance from \(\{0.1, 0.01, 0.001\}\) (`CHALLENGE_TOLERANCES`) whose smallest qualifying power \(k^*\) satisfies \(2 \le k^* \le 7\) (\(n \ge 4\)). Resets \(k = 0\) and grades the student’s \(k\) as `correct` (\(k = k^*\)), `tooFew` (\(k < k^*\)), or `tooMany` (\(k > k^*\)).

---

## Controls, Ranges & Defaults

| Control | Screen(s) | Range | Default | Step |
|---|---|---|---|---|
| Function | Build / Convergence | 9 (incl. `custom`) / 8 named | `square` / `exp` | — |
| Rule | Build | 8 rules | `left` | — |
| Subintervals \(n\) | Build | \([1, 64]\) | \(4\) | \(1\) |
| Total area (\(\int |f|\)) | Build | boolean | `false` | — |
| Bounds \(a, b\) | Build (named functions) | Function `view`, \(b - a \ge 0.2\) | Function default `[a, b]` | \(0.05\) (keyboard: \(0.25\) / Shift \(0.05\)) |
| Interior border | Build (\(n > 1\)) | `(left + spacing, right − spacing)` | — | \(0.5\%\) of \((b - a)\) |
| Custom knot heights | Build (`custom`) | \([-1.2, 4.3]\) | `[1, 2.5, 0.5, -0.5, 2]` | \(0.05\) (keyboard: \(0.2\) / Shift \(0.05\)) |
| Refinement power \(k\) (\(n = 2^k\)) | Convergence | \(\{0, 1, \dots, 7\}\) (\(n = 1\)–\(128\)) | \(0\) (\(n = 1\)) | \(1\) (Halve / Double) |

---

## Simplifications & Numerical Notes

- **Roundoff floor on log–log plots:** Exact rules (such as Trapezoid on `line` or Simpson on `square`, `line`, `arch`, `cubic`) produce errors near machine epsilon; `drawConvergence` floors displayed errors at `ERROR_FLOOR = 1e-15` and hides order ratios once errors drop below `1e-12`.
- **Smooth integrands:** All library integrands are continuous on their allowed drag windows (`reciprocal` starts at `view[0] = 0.25`, `root` starts at `0`), avoiding poles inside \([a, b]\).
- **Simpson rule formulation:** On each subinterval \([x_i, x_{i+1}]\), `simpson` applies Simpson’s \(1/3\) rule using the subinterval’s own midpoint, so it works on arbitrary non-uniform partitions and for any \(n \ge 1\) (not just even \(n\)).
