export type DeclarationKind = "artifact" | "step";

export const declarationKinds = new WeakMap<object, DeclarationKind>();
