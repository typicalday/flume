# Working on Owenflow

A human owns the application graph, artifact definitions, and acceptance examples. A step task delegates one existing implementation. Read its approved contract and examples before editing. Implement only its promised transformation. Ask the owner to change the contract if the requested behavior cannot be expressed within it.

- Keep the graph, artifact IDs and schemas, task scope, fixtures, validation policy, lockfile, and CI outside the step agent's edit scope.
- Keep I/O at an authorized adapter. The first step profile accepts validated JSON and performs a pure transformation. State belonging to one invocation lives in that invocation.
- Preserve schema validation on ingress and on publication of step outputs. Return the declared outputs. Let the runtime own scheduling and trace events.
- Verify a step change through its public entry point with both an accepted input and a refusal. Use the trusted task scope checker in addition to the project gate.
- Framework or policy changes require a separate platform task. Show a legal case that passes and an illegal case that fails for each new restriction. Observe the real consequence when a rule involves a runtime boundary.

The product owner uses Sol for implementation and independent verification. Release and permission changes must identify their scope and evidence. Keep private credentials, tenant payloads, and local operational records outside this public repository.
