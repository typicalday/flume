import assert from "node:assert/strict";
import { test } from "node:test";
import { ArtifactDefinition, compileWorkflow, describeWorkflow, runWorkflow, StepDefinition, WorkflowRunError } from "../src/core/index.ts";
import type { Step } from "../src/core/step-api.ts";

interface Quote {
  text: string;
}

const quoteSchema = {
  type: "object",
  properties: { text: { type: "string", minLength: 1 } },
  required: ["text"],
} as const;

class OriginalQuote extends ArtifactDefinition<Quote> {
  constructor() {
    super("quote.original", quoteSchema);
  }
}

class RevisedQuote extends ArtifactDefinition<Quote> {
  constructor() {
    super("quote.revised", quoteSchema);
  }
}

test("a step can consume and produce separately named artifact declarations using one schema", async () => {
  const original = new OriginalQuote();
  const revised = new RevisedQuote();
  const inputs = { original };
  const outputs = { revised };
  type Revision = Step<typeof inputs, typeof outputs>;
  class ReviseQuote extends StepDefinition<typeof inputs, typeof outputs> {}
  const revise: Revision["run"] = ({ inputs }) => {
    assert.ok(Object.isFrozen(inputs.original));
    return { revised: { text: inputs.original.text.trim() } };
  };
  const step = new ReviseQuote({ id: "revise", inputs, outputs, run: revise });
  assert.ok(Object.isFrozen(step) && Object.isFrozen(step.inputs) && Object.isFrozen(step.outputs));
  assert.ok(Object.isFrozen(original) && Object.isFrozen(revised) && Object.isFrozen(original.schema));
  assert.equal(Object.isFrozen(inputs), false);
  assert.equal(Object.isFrozen(outputs), false);
  assert.deepEqual(original.schema, revised.schema);

  const workflow = compileWorkflow({ inputs, outputs, steps: [step] });
  const { trace, outputs: result } = await runWorkflow(workflow, { inputs: { original: { text: "  Owenflow  " } } });
  const text: string = result.revised.text;
  assert.equal(text, "Owenflow");
  assert.ok(Object.isFrozen(result.revised));
  assert.deepEqual(describeWorkflow(workflow).artifacts, ["quote.original", "quote.revised"]);
  assert.equal(trace[0]?.inputs[0]?.artifactName, "quote.original");
  assert.equal(trace[1]?.outputs[0]?.artifactName, "quote.revised");

  await assert.rejects(runWorkflow(workflow, { inputs: { original: new OriginalQuote() } }), (error) =>
    error instanceof WorkflowRunError && error.phase === "input");
  await assert.rejects(runWorkflow(workflow, { inputs: { original: { text: " " } } }), (error) =>
    error instanceof WorkflowRunError && error.phase === "step");
});

test("class admission is limited to Owenflow declarations", () => {
  class OtherArtifact {
    readonly name = "quote.other";
    readonly schema = quoteSchema;
  }
  assert.throws(() => compileWorkflow({ inputs: { other: new OtherArtifact() }, outputs: {}, steps: [] }),
    /must be a plain object/);
});
