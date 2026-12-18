/**
 * Prediction.ts
 *
 * Predict, then reveal. Shared file for file by the math sims; keep the copies
 * identical (this file has no sim prefix) and copy a fix to every sim.
 *
 * The student commits to one choice. The verdict is judged against `answer()`
 * at that moment, so it does not drift if the scene changes afterwards. The view
 * keeps the evidence that would settle the question hidden until
 * `revealedProperty` is true (see GatedNode). Changing any of the `rearmOn`
 * properties, such as a new function, rule or scenario, clears the prediction,
 * so the next question again starts hidden.
 */

import { DerivedProperty, Property, type TReadOnlyProperty } from "scenerystack/axon";

export type PredictionVerdict = "right" | "wrong";

export class Prediction<T> {
  /** The student's choice, or null before they commit. */
  public readonly choiceProperty = new Property<T | null>(null);
  public readonly verdictProperty = new Property<PredictionVerdict | null>(null);
  /** True once the student has committed: the gated evidence is shown. */
  public readonly revealedProperty: TReadOnlyProperty<boolean>;
  /** The answer when the student committed, for the feedback line. */
  public answeredAs: T | null = null;
  private readonly rearmListener = () => this.reset();
  private readonly answer: () => T;
  private readonly rearmOn: readonly TReadOnlyProperty<unknown>[];

  /**
   * @param answer - the right choice for the scene as it stands
   * @param rearmOn - properties whose change asks a new question
   */
  public constructor(answer: () => T, rearmOn: readonly TReadOnlyProperty<unknown>[] = []) {
    this.answer = answer;
    this.revealedProperty = new DerivedProperty([this.verdictProperty], (verdict) => verdict !== null);
    this.rearmOn = rearmOn;
    for (const property of rearmOn) {
      property.lazyLink(this.rearmListener);
    }
  }

  /** Records the choice and judges it against the current answer. */
  public commit(choice: T): void {
    const answer = this.answer();
    this.answeredAs = answer;
    this.choiceProperty.value = choice;
    this.verdictProperty.value = choice === answer ? "right" : "wrong";
  }

  public reset(): void {
    this.answeredAs = null;
    this.choiceProperty.reset();
    this.verdictProperty.reset();
  }

  public dispose(): void {
    for (const property of this.rearmOn) {
      property.unlink(this.rearmListener);
    }
    this.revealedProperty.dispose();
    this.choiceProperty.dispose();
    this.verdictProperty.dispose();
  }
}
