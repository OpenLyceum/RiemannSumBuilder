/**
 * riemannSumBuilderQueryParameters.ts
 *
 * Sim-specific startup query parameters. This is the single place where every
 * sim-specific query parameter is declared and documented. Public-facing
 * parameters (intended for end users / sharing links) must set `public: true`.
 *
 * ── How to add a query parameter ──────────────────────────────────────────────
 * 1. Add an entry below with a `type`, `defaultValue`, and (if user-facing)
 *    `public: true`. Add `isValidValue` to bound numeric ranges.
 * 2. If it should also be user-editable at runtime, surface it as a preference
 *    in RiemannSumBuilderPreferencesModel (initialize that Property from this query parameter).
 *
 * Usage: append e.g. `?rule=midpoint&predictFirst=false` to the sim URL.
 */

import { logGlobal } from "scenerystack/phet-core";
import { QueryStringMachine } from "scenerystack/query-string-machine";
import { methods } from "../common/model/RiemannSumBuilderModel.js";
import RiemannSumBuilderNamespace from "../RiemannSumBuilderNamespace.js";

const riemannSumBuilderQueryParameters = QueryStringMachine.getAll({
  /**
   * Whether the sim asks for a prediction before it shows the answer. On by
   * default: Build hides the exact integral, the error and the other rules'
   * sums until the student says whether the sum is too big, exact or too
   * small, and Convergence draws each error curve only as far as the student
   * has doubled n. Turn it off for a lecture demo or a worked example, where
   * the instructor wants every number and the full log–log curves on screen
   * from the start. Also a preference (Preferences → Simulation).
   */
  predictFirst: {
    type: "boolean",
    defaultValue: true,
    public: true,
  },

  /**
   * The rule the Build screen opens on (and returns to on Reset All): one of
   * left, right, midpoint, random, trapezoid, simpson, upper or lower. Lets a
   * shared link start a lesson on, say, the midpoint or trapezoid rule without
   * the student hunting for it in the rule bar. The Convergence screen always
   * compares its five estimate rules, so this does not affect it.
   */
  rule: {
    type: "string",
    defaultValue: "left",
    validValues: methods,
    public: true,
  },
});

RiemannSumBuilderNamespace.register("riemannSumBuilderQueryParameters", riemannSumBuilderQueryParameters);

// Log query parameters (for the console / PhET-iO).
logGlobal("phet.chipper.queryParameters");

export default riemannSumBuilderQueryParameters;
