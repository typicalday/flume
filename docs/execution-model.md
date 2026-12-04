# Owenflow execution model

Owenflow and Owenloop compose workflows through named artifacts. The owner binds
each step's input ports to artifact declarations. The consumer declares the
artifact it needs and the graph supplies its producer. A declaration name
identifies a role in the graph. A run-local occurrence identifies the particular
value available for that role during one invocation. [Owenflow graph compilation](https://github.com/typicalday/owenflow/blob/6ffe9e1cd9530c5cdedee9c92e5c5853429a828d/src/core/workflow.ts#L69-L151) · [Owenloop `buildGraph`](https://github.com/typicalday/owenloop/blob/4e0aca71ce59541b91fab7723ccb36da170f5c8a/src/model.ts#L1761-L1825)

## A request graph

Consider an endpoint that accepts credentials and a body. It seeds
`request.credentials` and `request.body`. A verifier produces `actor.verified`
while a parser independently produces `body.parsed`. The permission step
consumes both artifacts and produces `permissions.result`. The body can finish
while verification is still pending. The permission step becomes ready when
both outputs have been published.

The owner can compose this graph with either a session verifier or a token
verifier that satisfies the same `actor.verified` contract. The parser and
permission handler need no changes. Registering both as producers in one
graph fails compilation. This example illustrates composition-time selection.
An application that needs to choose per request can make that choice explicitly
in its adapter or in a single declared producer. The example describes wiring.
The application still supplies the actual credential and permission checks.

## What happens at runtime

**Owenflow** validates and freezes all seeded inputs before it starts handlers.
It schedules each step once per successful invocation as its dependencies
finish. A step publishes its outputs together after validation. A refusal stops
the run, signals running handlers to cancel and skips unstarted steps. Values
are immutable JSON snapshots and each committed occurrence has version 1.
The run owns its state in memory. It waits for every scheduled step to complete
before returning outputs, including steps that do not produce an exported
artifact. [Owenflow `runWorkflow`](https://github.com/typicalday/owenflow/blob/6ffe9e1cd9530c5cdedee9c92e5c5853429a828d/src/core/workflow.ts#L221-L361)

**Owenloop** keeps artifact state and version history in SQLite. Its ordinary
`inputsGreen` firing rule requires green inputs and an output debt. Providing
an input validates it where a schema applies, advances the version and calls
`settle`. Settlement materializes owed outputs and applies decisions to a
fixed point, so a changed input version can re-arm downstream work. An
authorized `reject` records a verdict on a built version and settles again.
Leases and input fingerprints support resumed work and stale-commit checks.
[Owenloop persistence and firing rules](https://github.com/typicalday/owenloop/blob/4e0aca71ce59541b91fab7723ccb36da170f5c8a/docs/design.md#L24-L86) · [`eligibleFirings`](https://github.com/typicalday/owenloop/blob/4e0aca71ce59541b91fab7723ccb36da170f5c8a/src/model.ts#L836-L896) · [`provideInput`](https://github.com/typicalday/owenloop/blob/4e0aca71ce59541b91fab7723ccb36da170f5c8a/src/engine.ts#L1531-L1559) · [`settle`](https://github.com/typicalday/owenloop/blob/4e0aca71ce59541b91fab7723ccb36da170f5c8a/src/engine.ts#L4400-L4433) · [`reject`](https://github.com/typicalday/owenloop/blob/4e0aca71ce59541b91fab7723ccb36da170f5c8a/src/engine.ts#L3653-L3765)

Owenflow's current HTTP adapter awaits the in-request workflow. Continuing work
after a response or on a remote worker would require a defined response
boundary, durable handoff and rules for resuming or retrying work. Those
behaviors are future design work. [Owenflow HTTP adapter](https://github.com/typicalday/owenflow/blob/6ffe9e1cd9530c5cdedee9c92e5c5853429a828d/examples/normalize-message/http.ts#L7-L24)

## Evidence and limits

In the request example, the permission step's input trace carries the same
`actor.verified` occurrence ID as the verifier's committed output. The trace
records producer and port, input availability, status and timing without payload or
exception details. Verification planning is a separate decision. Registered
integration claims can follow upstream dependencies, and a classifier can
distinguish a new artifact instance from a contract change. Unknown or
incomplete change classification, wiring or suite drift, or an uncovered
implementation or contract change selects the full registered suite. The
planner does not discover implementation changes, run suites, or establish
that past results can be reused. [Trace event schema](https://github.com/typicalday/owenflow/blob/6ffe9e1cd9530c5cdedee9c92e5c5853429a828d/src/core/trace.ts#L1-L30) · [Verification planner](https://github.com/typicalday/owenflow/blob/6ffe9e1cd9530c5cdedee9c92e5c5853429a828d/src/verification/index.ts#L110-L288)

One low-context trial used a fresh Sol agent with the normalizer's handler type,
behavior and three examples. It produced this replacement body without reading
the repository.

```ts
const words = inputs.request.message.match(/\S+/g) ?? [];
return { result: { message: words.join(' '), words: words.length } };
```

To reproduce the check, use a disposable checkout of the [trial base](https://github.com/typicalday/owenflow/tree/d6722ea732efc025cafd813121be7fa4fe720df1),
install with `npm ci --ignore-scripts`, and replace only the handler body in
`examples/normalize-message/steps/normalize.ts`. Run the trusted scope and
project checks.

```sh
node .dev/check-step-scope.mjs d6722ea732efc025cafd813121be7fa4fe720df1 examples/normalize-message/steps/normalize.ts
.dev/checks.sh
```

The replacement passed both checks. Changing the protected contract's
`minimum` from 1 to 0 failed the scope check. Adding a `fetch` call to the
handler failed the static boundary check before execution. This trial tested one
delegation task under trusted review. Handlers run as trusted code in the host
process.
