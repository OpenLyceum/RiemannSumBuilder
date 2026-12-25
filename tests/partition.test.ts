import { describe, expect, it } from "vitest";
import {
  absoluteIntegral,
  convergenceMethods,
  evaluate,
  library,
  maximumPower,
  methods,
  neededPower,
  RiemannSumBuilderModel,
  signedError,
  spline,
  sum,
  uniform,
} from "../src/common/model/RiemannSumBuilderModel.js";

const square = (x: number) => evaluate("square", x);
const line = (x: number) => evaluate("line", x);

describe("Riemann sums", () => {
  it("keeps a dense partition ordered when either border limit is selected", () => {
    const model = new RiemannSumBuilderModel("build");
    model.setUniform(64);
    model.moveBound(1, 0.2);
    model.moveBorder(1, 1);
    expect(model.partition[1]).toBeCloseTo(0.0046875, 12);
    expect(model.partition[2]).toBeCloseTo(0.00625, 12);
    model.moveBorder(1, -1);
    expect(model.partition[1]).toBeCloseTo(0.0015625, 12);
    expect(model.partition).toHaveLength(65);
    model.dispose();
  });

  it("samples actual Darboux extrema, including cusps of the absolute value and spline overshoot", () => {
    const model = new RiemannSumBuilderModel("build");
    model.integrand.value = "sine";
    expect(sum(model.f, "upper", [0, 3], model.extrema)).toBe(3);
    model.absolute.value = true;
    expect(sum(model.f, "lower", [2, 4], model.extrema)).toBeCloseTo(0, 12);
    model.absolute.value = false;
    model.integrand.value = "custom";
    model.knots.value = [4.3, 4.3, -1.2, 4.3, 4.3];
    expect(sum(model.f, "upper", [0, 0.5], model.extrema)).toBeGreaterThan(2.59);
    model.dispose();
  });

  it("uses the chosen sample rule on the same intervals", () => {
    // Random samples at the midpoint by default.
    const expected = [1, 5, 2.5, 2.5, 3, 8 / 3, 5, 1];
    for (const [i, method] of methods.entries()) {
      expect(sum(square, method, uniform(2))).toBeCloseTo(expected[i] ?? 0, 12);
    }
    expect(sum(line, "midpoint", [0, 0.6, 1.5, 2])).toBeCloseTo(0);
    expect(sum(line, "trapezoid", [0, 0.6, 1.5, 2])).toBeCloseTo(0);
  });

  it("preserves coverage and border order through edits", () => {
    const model = new RiemannSumBuilderModel("build");
    model.select(3);
    model.split();
    model.moveBorder(4, 10);
    expect(model.partition).toEqual([0, 0.5, 1, 1.5, 1.99, 2]);
    model.merge();
    expect(model.partition).toEqual(uniform(4));
    model.dispose();
  });

  it("samples the random rule where its fractions say, and rerolls them on request", () => {
    const edges = uniform(4);
    expect(sum(square, "random", edges, undefined, [0, 0, 0, 0])).toBeCloseTo(sum(square, "left", edges), 12);
    expect(sum(square, "random", edges, undefined, [1, 1, 1, 1])).toBeCloseTo(sum(square, "right", edges), 12);
    const model = new RiemannSumBuilderModel("build");
    const before = model.fractions.value;
    expect(before.every((t) => t >= 0 && t < 1)).toBe(true);
    model.newSamples();
    expect(model.fractions.value).not.toEqual(before);
    model.dispose();
  });

  it("reduces the error for each method when refining the square preset", () => {
    // Simpson's rule is already exact for x², so only the lower-order rules can improve.
    for (const method of methods.filter((name) => name !== "simpson")) {
      const error = (n: number) => Math.abs(sum(square, method, uniform(n)) - 8 / 3);
      expect(error(128)).toBeLessThan(error(64));
    }
  });

  it("passes the custom spline through its knots and integrates it exactly", () => {
    const model = new RiemannSumBuilderModel("build");
    model.integrand.value = "custom";
    model.moveKnot(2, 3.02);
    expect(model.knots.value[2]).toBeCloseTo(3);
    const f = model.f;
    for (const [i, x] of [0, 0.5, 1, 1.5, 2].entries()) {
      expect(f(x)).toBeCloseTo(model.knots.value[i] ?? 0, 10);
    }
    // A fine midpoint sum approaches the closed-form spline integral.
    expect(sum(f, "midpoint", uniform(4096))).toBeCloseTo(model.exact, 6);
    model.moveKnot(0, 99);
    expect(model.knots.value[0]).toBeCloseTo(4.3);
    model.dispose();
  });

  it("reproduces a straight line exactly", () => {
    const f = spline([0, 1, 2, 3, 4]);
    expect(f(0.3)).toBeCloseTo(0.6, 12);
    expect(f(1.75)).toBeCloseTo(3.5, 12);
  });

  it("judges the convergence challenge against the fewest subintervals", () => {
    // Left sums of x² on [0, 2] err by about 4/n, so even 128 subintervals miss 0.01;
    // the midpoint rule errs by 2/(3n²) and first gets under 0.01 at n = 16.
    expect(neededPower({ integrand: "square", method: "left", tolerance: 0.01 })).toBe(null);
    expect(neededPower({ integrand: "square", method: "midpoint", tolerance: 0.01 })).toBe(4);
    const model = new RiemannSumBuilderModel("convergence");
    for (let i = 0; i < 20; i++) {
      model.newChallenge();
      const challenge = model.challenge.value;
      const needed = challenge ? neededPower(challenge) : null;
      expect(needed).not.toBeNull();
      expect(needed ?? 0).toBeGreaterThanOrEqual(2);
      model.power.value = (needed ?? 0) - 1;
      model.checkChallenge();
      expect(model.verdict.value).toBe("tooFew");
      model.power.value = needed ?? 0;
      model.checkChallenge();
      expect(model.verdict.value).toBe("correct");
    }
    model.integrand.value = model.integrand.value === "square" ? "arch" : "square";
    expect(model.challenge.value).toBeNull();
    model.dispose();
  });
});

describe("function library and bounds", () => {
  it("pairs every function with a matching antiderivative", () => {
    for (const entry of Object.values(library)) {
      const [a, b] = entry.bounds;
      // √x has an infinite slope at 0, which slows every rule down; the rest agree to 1e-7.
      const digits = entry.id === "root" ? 3 : 7;
      expect(sum(entry.f, "simpson", uniform(256, a, b))).toBeCloseTo(entry.F(b) - entry.F(a), digits);
    }
  });

  it("is exact for cubics with Simpson's rule on any partition", () => {
    const cubic = library.cubic;
    expect(sum(cubic.f, "simpson", [-1, -0.3, 0.4, 2])).toBeCloseTo(cubic.F(2) - cubic.F(-1), 12);
  });

  it("brackets the integral between the lower and upper sums", () => {
    const { f, F } = library.sine;
    const edges = uniform(8, 0, Math.PI);
    const exact = F(Math.PI) - F(0);
    expect(sum(f, "lower", edges)).toBeLessThan(exact);
    expect(sum(f, "upper", edges)).toBeGreaterThan(exact);
  });

  it("integrates |f| across sign changes", () => {
    const { f, F } = library.line;
    expect(absoluteIntegral(f, F, 0, 2)).toBeCloseTo(1, 12);
    const cubic = library.cubic;
    // x³ − 3x on [−1, 2]: |∫₋₁^√3| + |∫_√3^2| = 5/4 + 9/4 + 1/4 + ... computed from F.
    const root = Math.sqrt(3);
    const expected =
      Math.abs(cubic.F(0) - cubic.F(-1)) + Math.abs(cubic.F(root) - cubic.F(0)) + Math.abs(cubic.F(2) - cubic.F(root));
    expect(absoluteIntegral(cubic.f, cubic.F, -1, 2)).toBeCloseTo(expected, 10);
  });

  it("stretches the partition when a bound moves and resets it with a new function", () => {
    const model = new RiemannSumBuilderModel("build");
    model.moveBound(1, 3);
    expect(model.interval.value).toEqual([0, 2.5]);
    expect(model.partition).toEqual([0, 0.625, 1.25, 1.875, 2.5]);
    model.moveBound(0, 2.45);
    expect(model.interval.value).toEqual([2.3, 2.5]);
    model.setUniform(8);
    expect(model.partition).toHaveLength(9);
    model.integrand.value = "reciprocal";
    expect(model.interval.value).toEqual([1, 4]);
    expect(model.partition).toEqual(uniform(8, 1, 4));
    expect(model.exact).toBeCloseTo(Math.log(4), 12);
    model.absolute.value = true;
    model.integrand.value = "line";
    expect(model.exact).toBeCloseTo(1, 10);
    model.reset();
    expect(model.partition).toEqual(uniform(4));
    model.dispose();
  });

  it("integrates the custom spline from its antiderivative on any bounds", () => {
    const model = new RiemannSumBuilderModel("build");
    model.integrand.value = "custom";
    expect(sum(model.f, "simpson", uniform(512))).toBeCloseTo(model.exact, 8);
    model.dispose();
  });
});

describe("prediction on Build", () => {
  /** x − 1 with total area: the left sum is exact at n = 4 and too big at n = 5. */
  const makeLineModel = () => {
    const model = new RiemannSumBuilderModel("build");
    model.integrand.value = "line";
    model.absolute.value = true;
    return model;
  };

  it("keeps the judged numbers when n changes, and replaces them on the next commit", () => {
    const model = makeLineModel();
    expect(model.judged.value).toBeNull();
    model.predict("exact");
    const first = { verdict: "right", answer: "exact", method: "left", count: 4 };
    expect(model.judged.value).toMatchObject(first);
    expect(model.judged.value?.value).toBeCloseTo(1, 12);
    model.setUniform(5);
    expect(model.comparison).toBe("over");
    expect(model.prediction.revealedProperty.value).toBe(true);
    expect(model.judged.value).toMatchObject(first);
    // Right again, for a different answer.
    model.predict("over");
    expect(model.judged.value).toMatchObject({ verdict: "right", answer: "over", count: 5 });
    expect(model.judged.value?.value).toBeCloseTo(1.04, 12);
    model.dispose();
  });

  it("forgets the judged numbers when a new question is asked or the model is reset", () => {
    const model = makeLineModel();
    model.predict("under");
    expect(model.judged.value).toMatchObject({ verdict: "wrong", answer: "exact" });
    model.method.value = "right";
    expect(model.judged.value).toBeNull();
    model.predict("under");
    model.reset();
    expect(model.judged.value).toBeNull();
    model.dispose();
  });

  it("tells a small real error from rounding", () => {
    const model = new RiemannSumBuilderModel("build");
    model.integrand.value = "exp";
    model.method.value = "simpson";
    model.setUniform(64);
    expect(model.comparison).toBe("over");
    // Simpson's rule has no error on a cubic, only rounding.
    model.integrand.value = "cubic";
    for (let n = 1; n <= 64; n++) {
      model.setUniform(n);
      expect(model.comparison).toBe("exact");
    }
    expect(signedError(2 + 1e-15, 2)).toBe(0);
    expect(signedError(2 - 1e-9, 2)).toBeLessThan(0);
    model.dispose();
  });
});

describe("convergence", () => {
  it("shows no error curve beyond n = 1 after a new challenge", () => {
    const model = new RiemannSumBuilderModel("convergence");
    let changed = 0;
    let unchanged = 0;
    for (let i = 0; i < 200; i++) {
      model.power.value = maximumPower;
      expect(model.reached.value).toBe(maximumPower);
      const before = model.integrand.value;
      model.newChallenge();
      expect(model.power.value).toBe(0);
      expect(model.reached.value).toBe(0);
      if (model.integrand.value === before) {
        unchanged++;
      } else {
        changed++;
      }
    }
    expect(changed).toBeGreaterThan(0);
    expect(unchanged).toBeGreaterThan(0);
    model.dispose();
  });

  it("remembers the largest n reached until the function changes", () => {
    const model = new RiemannSumBuilderModel("convergence");
    model.power.value = 5;
    model.power.value = 2;
    expect(model.reached.value).toBe(5);
    model.integrand.value = "sine";
    expect(model.reached.value).toBe(2);
    model.dispose();
  });

  it("uses intervals on which Left and Right are first order and every error keeps falling", () => {
    const model = new RiemannSumBuilderModel("convergence");
    for (const { id, f, F } of Object.values(library)) {
      model.integrand.value = id;
      const [a, b] = model.interval.value;
      const error = (method: (typeof convergenceMethods)[number], power: number) =>
        Math.abs(signedError(sum(f, method, uniform(2 ** power, a, b)), F(b) - F(a)));
      for (const method of convergenceMethods) {
        for (let power = 1; power <= maximumPower; power++) {
          const [coarse, fine] = [error(method, power - 1), error(method, power)];
          expect(fine === 0 ? coarse : fine, `${id} ${method} 2^${power}`).toBeLessThanOrEqual(coarse);
        }
      }
      for (const method of ["left", "right"] as const) {
        const order = Math.log2(error(method, maximumPower - 1) / error(method, maximumPower));
        expect(order, `${id} ${method}`).toBeCloseTo(1, 1);
      }
    }
    model.dispose();
  });
});

describe("picking and moving borders and bounds", () => {
  it("grabs the nearest border, and none from the middle of a narrow subinterval", () => {
    const model = new RiemannSumBuilderModel("build");
    const reach = 0.03;
    model.setUniform(32);
    // Subinterval 17 (index 16) runs from border 16 to border 17.
    expect(model.borderNear(16.5 / 16, reach)).toBeNull();
    expect(model.borderNear(16.1 / 16, reach)).toBe(16);
    expect(model.borderNear(16.9 / 16, reach)).toBe(17);
    model.setUniform(64);
    expect(model.borderNear(33 / 32, reach)).toBe(33);
    // The bounds are not borders.
    expect(model.borderNear(0, reach)).toBeNull();
    model.setUniform(4);
    expect(model.borderNear(0.52, reach)).toBe(1);
    expect(model.borderNear(0.54, reach)).toBeNull();
    model.dispose();
  });

  it("lands on multiples of π on sin x, by arrow-key steps too", () => {
    const model = new RiemannSumBuilderModel("build");
    model.integrand.value = "sine";
    const step = (dx: number) => model.moveBound(1, model.interval.value[1] + dx);
    step(0.25);
    expect(model.interval.value[1]).toBeCloseTo(3.4, 12);
    step(-0.25);
    expect(model.interval.value[1]).toBe(Math.PI);
    step(0.05);
    expect(model.interval.value[1]).toBeCloseTo(3.2, 12);
    step(-0.05);
    step(-0.05);
    expect(model.interval.value[1]).toBeCloseTo(3.1, 12);
    model.moveBound(1, 6.3);
    expect(model.interval.value[1]).toBe(2 * Math.PI);
    expect(model.exact).toBeCloseTo(0, 12);
    // Other functions stay on the plain grid.
    model.integrand.value = "root";
    model.moveBound(1, 3.15);
    expect(model.interval.value[1]).toBeCloseTo(3.15, 12);
    model.dispose();
  });

  it("restores equal widths at the same n", () => {
    const model = new RiemannSumBuilderModel("build");
    model.moveBorder(1, 0.7);
    expect(model.isUniform).toBe(false);
    model.setUniform(4);
    expect(model.partition).toEqual(uniform(4));
    model.dispose();
  });
});
