import { declarationKinds } from "./declaration.ts";
import type { DeclarationKind } from "./declaration.ts";

export function dataEntries(value: unknown, context: string, declaration?: DeclarationKind): [string, unknown][] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${context} must be a plain object`);
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null &&
      (declaration === undefined || declarationKinds.get(value) !== declaration)) {
    throw new TypeError(`${context} must be a plain object`);
  }
  return Reflect.ownKeys(value).map((key) => {
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== "string" || !property?.enumerable || !("value" in property)) {
      throw new TypeError(`${context} must contain only enumerable string data properties`);
    }
    return [key, property.value];
  });
}

export function snapshotJson(value: unknown, context: string, freeze = true): unknown {
  const ancestors = new Set<object>();
  function copy(current: unknown, path: string): unknown {
    if (
      current === null ||
      typeof current === "string" ||
      typeof current === "boolean" ||
      (typeof current === "number" && Number.isFinite(current))
    ) {
      return current;
    }
    if (typeof current !== "object") {
      throw new TypeError(`${path} must be a JSON value`);
    }
    if (ancestors.has(current)) {
      throw new TypeError(`${path} contains a cycle`);
    }
    ancestors.add(current);
    let snapshot: object;
    if (Array.isArray(current)) {
      if (Reflect.ownKeys(current).length !== current.length + 1) {
        throw new TypeError(`${path} must be a dense JSON array`);
      }
      const items: unknown[] = [];
      for (let index = 0; index < current.length; index++) {
        const slot = Object.getOwnPropertyDescriptor(current, index);
        if (!slot?.enumerable || !("value" in slot)) {
          throw new TypeError(`${path}/${index} must be a data property`);
        }
        items.push(copy(slot.value, `${path}/${index}`));
      }
      snapshot = items;
    } else {
      snapshot = Object.fromEntries(
        dataEntries(current, path).map(([key, item]) => [key, copy(item, `${path}/${key}`)]),
      );
    }
    ancestors.delete(current);
    return freeze ? Object.freeze(snapshot) : snapshot;
  }
  return copy(value, context);
}
