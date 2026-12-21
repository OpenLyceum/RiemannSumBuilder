import { describe, expect, it } from "vitest";
import { BuildModel } from "../src/build/model/BuildModel.js";
import { methods } from "../src/common/model/RiemannSumBuilderModel.js";
import { RiemannSumBuilderPreferencesModel } from "../src/preferences/RiemannSumBuilderPreferencesModel.js";
import riemannSumBuilderQueryParameters from "../src/preferences/riemannSumBuilderQueryParameters.js";

describe("query parameters and preferences", () => {
  it("defaults to predicting first and opening Build on the left rule", () => {
    expect(riemannSumBuilderQueryParameters.predictFirst).toBe(true);
    expect(riemannSumBuilderQueryParameters.rule).toBe("left");
    expect(methods).toContain(riemannSumBuilderQueryParameters.rule);
  });

  it("initializes predictFirstProperty from the query parameter and resets to it", () => {
    const preferences = new RiemannSumBuilderPreferencesModel();
    expect(preferences.predictFirstProperty.value).toBe(riemannSumBuilderQueryParameters.predictFirst);
    preferences.predictFirstProperty.value = false;
    preferences.reset();
    expect(preferences.predictFirstProperty.value).toBe(true);
  });

  it("opens Build on the requested rule and Reset All returns to it", () => {
    const model = new BuildModel("trapezoid");
    expect(model.method.value).toBe("trapezoid");
    model.method.value = "simpson";
    model.reset();
    expect(model.method.value).toBe("trapezoid");
    model.dispose();
  });
});
