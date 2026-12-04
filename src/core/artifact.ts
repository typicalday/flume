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
