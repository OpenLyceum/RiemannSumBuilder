import {
  BasicActionsKeyboardHelpSection,
  ComboBoxKeyboardHelpSection,
  TwoColumnKeyboardHelpContent,
} from "scenerystack/scenery-phet";

export class ConvergenceKeyboardHelpContent extends TwoColumnKeyboardHelpContent {
  public constructor() {
    // No sliders here: the function is a combo box and n is set by the Double/Halve buttons.
    super([new ComboBoxKeyboardHelpSection()], [new BasicActionsKeyboardHelpSection()]);
  }
}
