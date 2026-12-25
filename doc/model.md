# Riemann Sum Builder — Model

Educator-facing guide to the integrands, summation rules, partition controls and convergence
challenge. Code structure and design choices are in
[implementation-notes.md](./implementation-notes.md).

## Overview

Riemann Sum Builder models definite integrals \(\int_a^b f(x)\,dx\) as limits of partition sums
across two screens:

- **Build** — construct uniform or non-uniform partitions on `[a, b]`, compare eight summation
  rules (Left, Right, Midpoint, Random, Trapezoid, Simpson, Upper and Lower Darboux sums), toggle
  signed integral vs **Total area** \(\int_a^b |f(x)|\,dx\), or shape a 5-knot custom natural cubic
  spline.
- **Convergence** — refine uniform partitions `n = 2^k` (`k = 0..7`, `n = 1..128`) on a log–log
  error plot for five estimate rules, read the empirical convergence order, and solve a
  "fewest subintervals for a target tolerance" challenge.

**Predict, then reveal:** on **Build**, students first predict whether the active rule's sum is
**too large**, **exact** or **too small** relative to the integral; the exact integral, error and
comparison sums stay hidden until that commitment is made (changing the function, rule, `[a, b]`,
custom curve or random sample asks again, whereas changing `n` keeps the gate open). On
**Convergence**, error curves are drawn only out to the largest `n = 2^k` the student has stepped
to so far (`model.reached`).

## Integrand library

| Key | Formula \(f(x)\) | Antiderivative \(F(x)\) | Default \([a, b]\) | Drag window | Stored critical points & zeros (`extrema`) |
|---|---|---|---|---|---|
| `square` (Build default) | \(x^2\) | \(x^3 / 3\) | \([0, 2]\) | \([-0.5, 2.5]\) | \(0\) |
| `line` | \(x - 1\) | \(x^2/2 - x\) | \([0, 2]\) | \([-0.5, 2.5]\) | \(1\) |
| `arch` | \(2x - x^2\) | \(x^2 - x^3/3\) | \([0, 2]\) (Convergence \([0, 1]\)) | \([-0.5, 2.5]\) | \(0, 1, 2\) |
| `sine` | \(\sin x\) | \(-\cos x\) | \([0, \pi]\) (Convergence \([0, \pi/2]\)) | \([-0.5, 6.5]\) | \(0, \pi/2, \pi, 3\pi/2, 2\pi\) |
| `exp` (Convergence default) | \(e^x\) | \(e^x\) | \([0, 2]\) | \([-1, 2.5]\) | none |
| `reciprocal` | \(1/x\) | \(\ln x\) | \([1, 4]\) | \([0.25, 4.5]\) | none |
| `root` | \(\sqrt{x}\) | \(\tfrac{2}{3}x^{3/2}\) | \([0, 4]\) | \([0, 4.5]\) | \(0\) |
| `cubic` | \(x^3 - 3x\) | \(x^4/4 - \tfrac{3}{2}x^2\) | \([-1, 2]\) (Convergence \([0, 1]\)) | \([-2.2, 2.4]\) | \(-\sqrt{3}, -1, 0, 1, \sqrt{3}\) |
| `custom` (Build only) | Natural cubic spline through 5 knots | Exact piecewise quartic (`splineAntiderivative`) | \([0, 2]\) (fixed) | \([0, 2]\) | Analytic stationary points & bisected zeros (`splineExtrema`) |

Three functions use another interval on Convergence. On their Build intervals \(f(a) = f(b)\), so Left
and Right equal the trapezoid sum and would look second order.

The `custom` spline interpolates knots at `x ∈ {0, 0.5, 1, 1.5, 2}` (default heights
`[1, 2.5, 0.5, -0.5, 2]`, draggable over `[-1.2, 4.3]` in `0.05` steps) with zero end curvature,
solved by tridiagonal elimination (`curvatures`).

## Summation rules and exact integrals

Given partition borders \(a = x_0 < x_1 < \dots < x_n = b\) with \(\Delta x_i = x_{i+1} - x_i\):

| Rule | Contribution on \([x_i, x_{i+1}]\) | Typical uniform-\(n\) order | On Convergence? |
|---|---|---|---|
| **Left** (`left`, default) | \(f(x_i)\,\Delta x_i\) | \(O(n^{-1})\) | Yes |
| **Right** (`right`) | \(f(x_{i+1})\,\Delta x_i\) | \(O(n^{-1})\) | Yes |
| **Midpoint** (`midpoint`) | \(f\!\bigl(\tfrac{x_i + x_{i+1}}{2}\bigr)\Delta x_i\) | \(O(n^{-2})\) | Yes |
| **Random** (`random`) | \(f(x_i + u_i\Delta x_i)\,\Delta x_i,\; u_i \in [0, 1)\) | \(O(n^{-1})\) (stochastic) | No |
| **Trapezoid** (`trapezoid`) | \(\tfrac{1}{2}\bigl(f(x_i) + f(x_{i+1})\bigr)\Delta x_i\) | \(O(n^{-2})\) | Yes |
| **Simpson** (`simpson`) | \(\tfrac{1}{6}\bigl(f(x_i) + 4f(\tfrac{x_i + x_{i+1}}{2}) + f(x_{i+1})\bigr)\Delta x_i\) | \(O(n^{-4})\) | Yes |
| **Upper** (`upper`, Darboux) | \(\bigl(\max_{x \in [x_i, x_{i+1}]} f(x)\bigr)\Delta x_i\) | Upper bound (\(\ge \int f\)) | No |
| **Lower** (`lower`, Darboux) | \(\bigl(\min_{x \in [x_i, x_{i+1}]} f(x)\bigr)\Delta x_i\) | Lower bound (\(\le \int f\)) | No |

- **Persistent random fractions.** `random` stores 64 sample fractions \(u_i \in [0, 1)\), so
  dragging borders shifts sample points smoothly inside their subintervals; **New random samples**
  (and Reset All) rerolls them.
- **Exact Darboux bounds.** `upper` and `lower` evaluate \(f\) at subinterval endpoints plus every
  stationary point and zero inside `[x_i, x_{i+1}]` from `extrema`, guaranteeing
  `Lower ≤ Exact ≤ Upper` even when **Total area** (\(|f|\)) creates cusps at zeros of \(f\).
- **Signed vs total area.** Signed integrals use \(F(b) - F(a)\). With **Total area** checked,
  `[a, b]` is split at sign changes of \(f\) (512-interval scan + 60-step bisection) to sum
  \(|F(r_{k+1}) - F(r_k)|\).

## Screen behavior, ranges and defaults

- **Build partitions (`n ∈ [1, 64]`, default `4`):** Bounds `a`, `b` snap to `0.05` with
  `b − a ≥ 0.2` (arrow keys `0.25`, Shift `0.05`) and rescale interior borders proportionally.
  On `sin x` the bounds also land on multiples of `π`, which replace the grid points within `0.025`.
  **Equal widths** restores a uniform partition at the same `n`.
  **Split** bisects the selected subinterval (`n < 64`, width `≥ 2 · spacing`); **Merge** deletes
  an interior border (`n > 1`); interior borders keep minimum spacing `min(0.01, (b − a)/(2n))`.
- **Convergence (`k ∈ {0..7}`, default `0` on `e^x`):** Convergence opens on `e^x` because
  Simpson's rule is exact on `x²`. Plots \(\log_{10}|S_n - I|\) vs \(k = \log_2 n\) and shows
  empirical order \(\log_2(e_{n/2}/e_n)\) once `k > 0` and neither error is zero to rounding.
  Errors read to three significant figures. **New
  challenge** chooses a random named integrand, convergence rule and tolerance in
  `{0.1, 0.01, 0.001}` whose minimal qualifying power satisfies `2 ≤ k* ≤ 7`, grading the student's
  `k` as `correct`, `tooFew` or `tooMany`.

## Simplifications and assumptions

- **Continuous integrands on bounded windows:** `reciprocal` is restricted to `x ≥ 0.25` and `root`
  to `x ≥ 0`, so improper integrals and interior poles never arise.
- **Per-subinterval Simpson's 1/3 rule:** `simpson` evaluates the 3-point quadratic rule using each
  subinterval's own midpoint, so it applies to any `n ≥ 1` and non-uniform partitions rather than
  requiring an even number of equal panels.
- **Floating-point floor on log–log plots:** A sum within `10⁻¹³` of the integral,
  relative to their size, counts as exact (e.g. Trapezoid on `line` or Simpson on cubics). Exact
  rules have no point on the logarithmic axis, so a line under the graph names them.

## References

- No external dataset. Riemann and Darboux sums, Trapezoid and Simpson's rules as in a standard
  calculus sequence, e.g. OpenStax *Calculus Volume 1* (*Approximating Areas*) and *Volume 2*
  (*Numerical Integration*).
