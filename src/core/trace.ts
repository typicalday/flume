export type ArtifactSource =
  | { readonly kind: "seeded" }
  | { readonly kind: "step"; readonly stepId: string };

export interface TraceArtifact {
  readonly artifactId: string;
  readonly artifactName: string;
  readonly version: 1;
  readonly source: ArtifactSource;
  readonly port: string;
}

export interface TraceInput extends TraceArtifact {
  readonly available: boolean;
}

export interface TraceEvent {
  readonly runId: string;
  readonly stepId: string;
  readonly status: "started" | "succeeded" | "failed" | "skipped" | "cancelled";
  /** Event time in milliseconds relative to the start of the run. */
  readonly elapsedMs: number;
  /** Time from the start of the run until this step started or was skipped. */
  readonly waitMs: number;
  /** Time from step start until termination. Null before start or for skipped steps. */
  readonly durationMs: number | null;
  readonly inputs: readonly TraceInput[];
  /** Committed outputs. Empty until the step succeeds. */
  readonly outputs: readonly TraceArtifact[];
}
