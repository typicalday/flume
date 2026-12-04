import { declarationKinds } from "./declaration.ts";
import { snapshotJson } from "./json.ts";

export type JsonValue = null | boolean | number | string | readonly JsonValue[] | {
  readonly [key: string]: JsonValue;
};
export type JsonSchema = boolean | { readonly [keyword: string]: JsonValue };

declare const payload: unique symbol;

export interface Artifact<T> {
  readonly name: string;
  readonly schema: JsonSchema;
  readonly [payload]?: T;
}

export class ArtifactDefinition<T> implements Artifact<T> {
  declare readonly [payload]?: T;
  readonly name: string;
  readonly schema: JsonSchema;

  constructor(name: string, schema: JsonSchema) {
    this.name = name;
    this.schema = snapshotJson(schema, "artifact schema") as JsonSchema;
    Object.freeze(this);
    declarationKinds.set(this, "artifact");
  }
}

export function defineArtifact<T>(name: string, schema: JsonSchema): Artifact<T> {
  return { name, schema };
}

export type ArtifactMap = Readonly<Record<string, Artifact<unknown>>>;

export type ArtifactValues<Ports extends ArtifactMap> = {
  readonly [Port in keyof Ports]: Ports[Port] extends Artifact<infer T> ? T : never;
};

export type DeepReadonly<T> = T extends object
  ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T;
