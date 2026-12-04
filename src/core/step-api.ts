import type { ArtifactMap, ArtifactValues, DeepReadonly } from "./artifact.ts";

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

export function defineStep<const Inputs extends ArtifactMap, const Outputs extends ArtifactMap>(
  step: Step<Inputs, Outputs>,
): Step<Inputs, Outputs> {
  return step;
}
