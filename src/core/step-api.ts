import type { ArtifactMap, ArtifactValues, DeepReadonly } from "./artifact.ts";
import { declarationKinds } from "./declaration.ts";
import { dataEntries } from "./json.ts";

export interface StepContext<Inputs extends ArtifactMap> {
  readonly inputs: DeepReadonly<ArtifactValues<Inputs>>;
  readonly signal: AbortSignal;
}

export interface Step<Inputs extends ArtifactMap, Outputs extends ArtifactMap> {
  readonly id: string;
  readonly inputs: Inputs;
  readonly outputs: Outputs;
  readonly run: (context: StepContext<Inputs>) =>
    DeepReadonly<ArtifactValues<Outputs>> | Promise<DeepReadonly<ArtifactValues<Outputs>>>;
}

export class StepDefinition<const Inputs extends ArtifactMap, const Outputs extends ArtifactMap>
implements Step<Inputs, Outputs> {
  readonly id: string;
  readonly inputs: Inputs;
  readonly outputs: Outputs;
  readonly run: Step<Inputs, Outputs>["run"];

  constructor({ id, inputs, outputs, run }: Step<Inputs, Outputs>) {
    this.id = id;
    this.inputs = Object.freeze(Object.fromEntries(dataEntries(inputs, "step inputs"))) as Inputs;
    this.outputs = Object.freeze(Object.fromEntries(dataEntries(outputs, "step outputs"))) as Outputs;
    this.run = run;
    Object.freeze(this);
    declarationKinds.set(this, "step");
  }
}

export function defineStep<const Inputs extends ArtifactMap, const Outputs extends ArtifactMap>(
  step: Step<Inputs, Outputs>,
): Step<Inputs, Outputs> {
  return step;
}
