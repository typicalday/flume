# Owenflow engineering charter

Owenflow makes a backend operation legible in three places: its approved graph says what can happen, a step contract says what one implementation owes, and a run trace says what happened to a particular invocation. A developer changing a normalizer should be able to edit and test that step without reading the HTTP adapter or learning the scheduler.

## Who decides what

The application owner and a design collaborator define the graph and each step's semantics, input and output artifact roles, JSON Schemas, failure behavior, allowed capabilities, and independent acceptance cases. Step authors operate within that declaration. Framework maintainers own graph admission and execution. The acceptance authority controls the trusted check implementation and the approved task boundary. A candidate's own green CI report is only one piece of evidence.

Use named, versionable artifacts and explicit consumes/produces relationships as in Owenloop. Validate external data using a documented JSON Schema profile and the same worker-compatible validator family Owenloop uses. Hono is an HTTP integration. Ordinary step code should also work from CLI or any caller with the same artifact inputs. Every optional capability should earn its place through an actual use case and a verifiable contract.

## Foundation acceptance

| Requirement | Evidence owed |
|---|---|
| Composition belongs to the designer | Reject missing producers, ambiguous producers, and cycles before invoking handlers. A step-only task cannot edit its own schema, graph, tests, or policy. |
| Artifact boundaries are enforceable | Reject malformed requests and invalid step outputs. A failure while validating one output prevents partial publication and dependent execution. |
| Execution is local and scoped | A branching flow overlaps independent steps, gates a join, and handles two concurrent calls independently. Show a conforming Owenloop graph and identify intentional differences. |
| A low-context contributor can edit one unit | Provide a protected behavior contract with explicit example inputs, expected outputs, and refusals. Keep the legal implementation path short and exercise forbidden alternatives in tests. |
| Observability is part of the contract | Explain readiness and final outcome using stable definition identities, invocation-local artifact occurrences, producer/consumer relationships, and elapsed time. Exercise concurrent requests and failures. Default trace metadata should omit user payloads. |
| Verification can be selective and explainable | Declare what each suite covers, report the affected suites and reasons for selection, and select the full registered suite when change knowledge is insufficient. Re-executing work on a new artifact and retesting a module implementation are separate decisions. |
| Transport and packaging are real | Run one operation from Hono and the CLI, execute a Workers-compatible integration test, and prove an external TypeScript consumer can run the locally packed core without adding a router. |

## Later engineering decisions

Signed independent module releases, production authority enforcement, sandboxed execution, and recoverable remote work each require a separate proof. A reference-only consumer may survive a change to image bytes while a pixel-derived consumer needs recomputation. Evidence reuse needs verified build, contract, fixture, dependency and policy identities. Start with explainable selection before promising safe reuse of stored verdicts. Compare a simple pinned module registry with Cordis on the same isolated workload before adopting a plugin lifecycle dependency.

## Method

Use pstack's feature silos, typed boundaries, invariant ledger, independent negative controls, and observable verification. Use the Owenloop delivery line for committed, attributed work, with clear receipts for local versus hosted runs. [Pstack project guide](https://github.com/typicalday/pstack-project-playbook/blob/fa05ccd8d3ccb803cd8cf6d4774fcda8efc3b597/docs/pstack-react-typescript-project-guide.md)
