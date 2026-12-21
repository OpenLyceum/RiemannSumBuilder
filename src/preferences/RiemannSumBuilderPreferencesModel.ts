/**
 * RiemannSumBuilderPreferencesModel.ts
 *
 * Model for the simulation-specific preferences shown in Preferences →
 * Simulation. Each preference Property takes its initial value from the
 * corresponding query parameter in riemannSumBuilderQueryParameters.
 *
 * The sim's one preference is whether the answers wait for a prediction: the
 * exact integral and errors on Build, the full error curves on Convergence.
 */
import { BooleanProperty } from "scenerystack/axon";
import type { Tandem } from "scenerystack/tandem";
import RiemannSumBuilderNamespace from "../RiemannSumBuilderNamespace.js";
import riemannSumBuilderQueryParameters from "./riemannSumBuilderQueryParameters.js";

export class RiemannSumBuilderPreferencesModel {
  /** Whether Build gates the exact integral behind a prediction and Convergence reveals curves step by step. */
  public readonly predictFirstProperty: BooleanProperty;

  public constructor(tandem?: Tandem) {
    this.predictFirstProperty = new BooleanProperty(
      riemannSumBuilderQueryParameters.predictFirst,
      tandem ? { tandem: tandem.createTandem("predictFirstProperty") } : undefined,
    );
  }

  public reset(): void {
    this.predictFirstProperty.reset();
  }
}

RiemannSumBuilderNamespace.register("RiemannSumBuilderPreferencesModel", RiemannSumBuilderPreferencesModel);
