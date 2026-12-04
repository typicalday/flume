# Owenflow

Owenflow is a TypeScript framework for code-first backend workflows. The application owner declares a graph of typed JSON artifacts and steps. Owenflow validates the graph before execution, schedules independent work as soon as its inputs are ready, and records a trace for each invocation.

The execution model describes graph compilation, artifact readiness, and the lifetime of a run. [Execution model](docs/execution-model.md)

## Run the checkout

Use Node.js 22.13 or later. From this checkout, install the locked dependencies and run the message-normalization example.

```sh
npm ci --ignore-scripts
npm run example -- '{"message":"  Hello    Owenflow  "}'
```

The CLI prints `{"message":"Hello Owenflow","words":2}`. The same workflow runs through the Hono adapter. This calls its HTTP entry point in-process.

```sh
node --disable-warning=ExperimentalWarning --experimental-strip-types --input-type=module <<'JS'
import { app } from './examples/normalize-message/http.ts';

const response = await app.request('/normalize', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ message: '  Hello    Owenflow  ' }),
});
console.log(response.status, await response.json());
JS
```

The adapter returns HTTP 200 with the normalized message and word count. A blank message or invalid JSON returns HTTP 400. Run `npm run check` for the checkout's type, boundary, integration, and build checks.

## Use the packaged framework

Pack from the Owenflow checkout and install the tarball in an application project. The commands below make a temporary project for trying the example.

```sh
owenflow_demo=$(mktemp -d)
npm pack --pack-destination "$owenflow_demo"
mkdir "$owenflow_demo/app"
cd "$owenflow_demo/app"
npm init -y
npm install "../typicalday-owenflow-0.1.0.tgz"
npm install --save-dev typescript@5.9.3
```

The private package provides `@typicalday/owenflow` for workflow compilation and execution, `@typicalday/owenflow/artifact` for artifact declarations, `@typicalday/owenflow/step-api` for step authoring types, and `@typicalday/owenflow/verification` for verification planning. Hono is an example development dependency. From the Owenflow checkout, `npm run check:package` packs and tests the public JavaScript modules and TypeScript declarations in a separate project.

Create the following files in the temporary application. The owner keeps the contract and graph under review and delegates changes to the existing handler file. The handler consumes its typed input and returns its output without changing shared state.

`contracts.mts`

```typescript
import { defineArtifact } from '@typicalday/owenflow/artifact';
import type { Step } from '@typicalday/owenflow/step-api';

const text = defineArtifact<string>('text', { type: 'string' });
const length = defineArtifact<number>('length', { type: 'integer', minimum: 0 });

export const countStep = { id: 'count', inputs: { text }, outputs: { length } };
export type CountHandler = Step<typeof countStep.inputs, typeof countStep.outputs>['run'];
```

`count.mts`

```typescript
import type { CountHandler } from './contracts.mjs';

export const count: CountHandler = ({ inputs }) => ({ length: inputs.text.length });
```

`main.mts`

```typescript
import { compileWorkflow, defineStep, runWorkflow } from '@typicalday/owenflow';
import { planVerification } from '@typicalday/owenflow/verification';
import type { VerificationSuite } from '@typicalday/owenflow/verification';
import { countStep } from './contracts.mjs';
import { count } from './count.mjs';

const compile = (run: typeof count) => compileWorkflow({
  inputs: countStep.inputs,
  steps: [defineStep({ ...countStep, run })],
  outputs: countStep.outputs,
});
const workflow = compile(count);
const { runId, outputs, trace } = await runWorkflow(workflow, { inputs: { text: 'Owenflow' } });
console.log(JSON.stringify({ runId, outputs, trace }, null, 2));

const suites: readonly VerificationSuite[] = [
  { id: 'count-step', subjects: [{ kind: 'step', step: 'count' }] },
  { id: 'text-schema', subjects: [{ kind: 'contract', artifact: 'text' }] },
];

const priorWorkflow = compile(({ inputs }) => ({ length: inputs.text.split('').length }));
const baseline = { workflow: priorWorkflow, suites };
const changes = [{ kind: 'implementation', step: 'count' }] as const;
const plan = planVerification(workflow, suites, { baseline, complete: true, changes });
const fallback = planVerification(workflow, suites, { baseline, complete: false, changes });
console.log(plan.mode, plan.selected.map(({ id }) => id), plan.deferred);
console.log(fallback.mode, fallback.selected.map(({ id }) => id), fallback.fallbackReasons);
```

```sh
npx tsc --module NodeNext --target ES2023 --strict --outDir dist main.mts
node dist/main.mjs
```

The workflow returns `{ length: 8 }`. The planner selects `count-step` for the classified handler change and defers `text-schema`. The incomplete change manifest selects both suites. Registered suites can make claims about a step, an input binding, a contract, an artifact instance, or an integration with upstream dependencies. A new instance can require evidence about that instance without changing its contract. The planner reports selections and reasons for a test runner to act on. Supply the approved baseline graph and suite inventory. The planner detects schema changes between graphs. It falls back to all registered suites when the baseline, classification, or relevant implementation or contract coverage is missing, or when graph wiring or suite declarations change.

## Selective verification walkthrough

Run the [image dimension example](examples/verification/workflow.ts) from this checkout after `npm ci`:

```sh
node --experimental-strip-types examples/verification/run.ts
```

The example calculates resize dimensions and orientation using JSON metadata. It does not read or modify image pixels. Lowering the maximum edge from 640 to 320 selects the resize check and the preview binding check. The preview uses the resulting dimensions and orientation. The receipt depends only on the upload ID, so the walkthrough defers its check and CI still runs it. The runner prints the reasons and executes the selected checks with Node’s test runner.

A second run swaps the width and height of a portrait while keeping the same schema. The resulting landscape plan passes schema validation. The resize step’s own test catches the rotation.

## Run traces and artifact validation

Each run gets an opaque ID. Trace events include the step ID, status, elapsed time relative to run start, wait time, and duration when the step started and ended. Artifact references identify seeded input or the step that produced it. They carry a run-local occurrence ID and version 1 for this single-attempt runtime. The occurrence ID stays the same when a downstream step reads that output. Only succeeded steps list committed outputs.

Trace records carry graph identifiers and timing without artifact values, exception text, or cancellation reasons. Use static identifiers in graph declarations. Failures expose a summary message, the run ID, and the trace through `WorkflowRunError`. Input validation details, handler exceptions, and cancellation reasons are available through its cause. Handle the cause within the host's error policy because it can contain application data.

Pass an `AbortSignal` with `runWorkflow(workflow, { inputs, signal })` to cancel. Owenflow signals running handlers, skips unstarted steps, and discards later outputs. A handler must cooperate with its signal to stop its own work. Execution state and traces are in memory for one invocation.

Artifact schemas use a Draft 2020-12 profile backed by `@cfworker/json-schema`. It supports JSON Schema objects and booleans, object and array constraints, scalar constraints, common applicators such as `allOf` and `if`, and static references to definitions and anchors in the same declared schema. Local reference fragments accept URI percent escapes and JSON Pointer escapes (`~0` and `~1`). Compilation rejects malformed recognized keywords, unresolved references, and reference cycles that recurse without descending into the data. Dynamic references, custom vocabularies, legacy recursive references, remote schema loading, `unevaluatedProperties`, and `unevaluatedItems` are outside the profile. Use `additionalProperties` and `items` to constrain extra properties and array elements within the same schema object. Owenflow validates plain JSON values and freezes their snapshots at entry and at each step's output boundary. The TypeScript payload type and JSON Schema must describe the same values.

## Step ownership

The normalization pilot separates the approved contract and graph from the implementation, acceptance tests, and transport. Run the scope checker from trusted policy against the owner-approved base and candidate. Static checks catch prohibited dependencies and out-of-scope edits. Owners control task scope, fixtures, and acceptance. Treat handler code as trusted code in the same process. [Step contribution rules](AGENTS.md) · [Engineering charter](docs/charter.md)
