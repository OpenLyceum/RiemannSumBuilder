import { NumberProperty } from "scenerystack/axon";
import { describe, expect, it } from "vitest";
import { Prediction } from "../src/common/model/Prediction.js";

describe("Prediction", () => {
  it("stays hidden until the student commits, and judges against the answer at that moment", () => {
    const scene = new NumberProperty(1);
    let answer = "up";
    const prediction = new Prediction<string>(() => answer, [scene]);
    expect(prediction.revealedProperty.value).toBe(false);
    prediction.commit("down");
    expect(prediction.verdictProperty.value).toBe("wrong");
    expect(prediction.revealedProperty.value).toBe(true);
    expect(prediction.answeredAs).toBe("up");
    answer = "down";
    expect(prediction.verdictProperty.value).toBe("wrong");
    prediction.commit("down");
    expect(prediction.verdictProperty.value).toBe("right");
    prediction.dispose();
    scene.dispose();
  });

  it("asks again when the scene changes, and stops listening once disposed", () => {
    const scene = new NumberProperty(1);
    const prediction = new Prediction<number>(() => 1, [scene]);
    prediction.commit(1);
    scene.value = 2;
    expect(prediction.revealedProperty.value).toBe(false);
    expect(prediction.choiceProperty.value).toBeNull();
    prediction.dispose();
    expect(scene.hasListeners()).toBe(false);
    scene.dispose();
  });
});
