/**
 * Memory-leak regression suite (fleet standard).
 *
 * List every model/view object that links Properties, adds listeners, or owns child
 * nodes, with a factory that builds a fresh instance. The shared harness in
 * tests/helpers/memoryLeak.ts (template-owned) checks that each one is garbage
 * collected after dispose() and leaves no survivors across repeated cycles
 * (idempotentDispose: true also checks a second dispose()). Add sim-specific leak
 * tests below using forceGC().
 */

import { BooleanProperty, StringProperty } from "scenerystack/axon";
import { Rectangle } from "scenerystack/scenery";
import { describe, it } from "vitest";
import { BuildModel } from "../src/build/model/BuildModel.js";
import { GatedNode } from "../src/common/GatedNode.js";
import { Plot } from "../src/common/LessonView.js";
import { Prediction } from "../src/common/model/Prediction.js";
import { RiemannSumBuilderModel } from "../src/common/model/RiemannSumBuilderModel.js";
import { ConvergenceModel } from "../src/convergence/model/ConvergenceModel.js";
import RiemannSumBuilderColors from "../src/RiemannSumBuilderColors.js";
import { describeDisposalLeaks, expectNoListenerGrowth } from "./helpers/memoryLeak.js";

/** Outlive every Prediction / GatedNode instance, as scene and localized Properties do in the sim. */
const predictionRearmProperty = new BooleanProperty(false);
const gatedRevealedProperty = new BooleanProperty(false);
const gatedMessageProperty = new StringProperty("Commit to a prediction first.");
const gatedEvidenceNode = new Rectangle(0, 0, 120, 40);

describeDisposalLeaks([
  { name: "RiemannSumBuilderModel", create: () => new RiemannSumBuilderModel("build") },
  { name: "BuildModel", create: () => new BuildModel() },
  { name: "ConvergenceModel", create: () => new ConvergenceModel() },
  // PlotHandle is file-private in LessonView: Plot.handle() builds it (with the keyboard
  // drag path) and dispose() detaches it from the plot.
  {
    name: "PlotHandle (via Plot.handle)",
    create: () =>
      new Plot(200, 150).handle({
        drag: () => undefined,
        keyboard: { name: new StringProperty("handle"), step: () => undefined },
      }),
  },
  {
    name: "Prediction",
    create: () => new Prediction(() => "over", [predictionRearmProperty]),
    keepAlive: () => [predictionRearmProperty],
  },
  {
    name: "GatedNode",
    create: () => new GatedNode(gatedEvidenceNode, gatedRevealedProperty, gatedMessageProperty),
    keepAlive: () => [gatedEvidenceNode, gatedRevealedProperty, gatedMessageProperty],
  },
]);

describe("GatedNode listener cleanup", () => {
  it("disposes internal placeholder, label, and border listeners on shared Properties", async () => {
    await expectNoListenerGrowth(
      [
        gatedRevealedProperty,
        gatedMessageProperty,
        RiemannSumBuilderColors.textColorProperty,
        gatedEvidenceNode.boundsProperty,
      ],
      () => {
        const node = new GatedNode(gatedEvidenceNode, gatedRevealedProperty, gatedMessageProperty);
        node.dispose();
      },
    );
  });
});
