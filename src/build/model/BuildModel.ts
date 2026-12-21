import { type Method, RiemannSumBuilderModel } from "../../common/model/RiemannSumBuilderModel.js";

export class BuildModel extends RiemannSumBuilderModel {
  public constructor(initialMethod?: Method) {
    super("build", initialMethod);
  }
}
