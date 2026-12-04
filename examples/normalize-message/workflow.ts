import { compileWorkflow, runWorkflow, StepDefinition } from '../../src/core/index.ts';
import { messageInput, normalizedMessage, normalizeMessageStep } from './contracts.ts';
import { normalize } from './steps/normalize.ts';

const workflow = compileWorkflow({
  inputs: { request: messageInput },
  steps: [new StepDefinition({ ...normalizeMessageStep, run: normalize })],
  outputs: { result: normalizedMessage },
});

export async function normalizeMessage(request: unknown, signal?: AbortSignal) {
  const { outputs } = await runWorkflow(workflow, {
    inputs: { request },
    ...(signal === undefined ? {} : { signal }),
  });
  return outputs.result;
}
