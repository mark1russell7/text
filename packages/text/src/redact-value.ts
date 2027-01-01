/**
 * This module finds and removes the secrets in each text of a value, for example of a JSON document.
 */
import { redactSecrets, type Secret } from "./redact-secrets.ts";
import { findSecretShapes, redactSecretShapes, SECRET_SHAPES, type RedactShapeOptions, type SecretShape, type SecretShapeMatch } from "./redact-shapes.ts";

/** A match of a shape in a string of a value. It does not hold the token. */
export interface ValueShapeMatch extends SecretShapeMatch {
  /** The keys and the indexes from the value to the string. For a match in a key, the last part is that key. */
  readonly path: readonly (string | number)[];
  /** The value is `true` for a match in a key of an object, and `false` for a match in a string. */
  readonly inKey: boolean;
}

/** A node of the walk of `findSecretShapesInValue`, with a link to its parent. */
interface WalkNode {
  readonly value: unknown;
  readonly key: string | number | undefined;
  readonly parent: WalkNode | undefined;
}

function pathOf(node: WalkNode): (string | number)[] {
  const path: (string | number)[] = [];
  for (let at: WalkNode | undefined = node; at?.key !== undefined; at = at.parent) path.push(at.key);
  return path.reverse();
}

/** The options of `findSecretShapesInValue`. */
export interface ValueScanOptions {
  /**
   * The keys that the scan skips at each level of the value, with each value under them. Use it for a field that holds
   * bytes in Base64, for example a signature. Such a text can have the shape of a token, and no person wrote it.
   */
  readonly skipKeys?: readonly string[];
}

/**
 * This function finds each match of each shape in each string of a value. The strings are the value itself, the items
 * of arrays, and the keys and the values of objects. Use it on a JSON document. A scan of the JSON text misses a token after an
 * escape, for example a token at the start of a line. The function examines each object one time, in the order of
 * the document.
 *
 * @param value - The value, for example the body of a JSON document.
 * @param shapes - The shapes to find. The default is `SECRET_SHAPES`.
 * @param options - The keys that the scan skips.
 * @returns Each match, with the path to its string. A value with no token gives an empty list.
 */
export function findSecretShapesInValue(value: unknown, shapes: readonly SecretShape[] = SECRET_SHAPES, options: ValueScanOptions = {}): ValueShapeMatch[] {
  const matches: ValueShapeMatch[] = [];
  const skipped = new Set<string | number>(options.skipKeys);
  const seen = new Set<object>();
  const stack: WalkNode[] = [{ value, key: undefined, parent: undefined }];
  while (stack.length > 0) {
    const node = stack.pop() as WalkNode;
    // A string key comes from an object. The index of an array is a number. The key comes before its value.
    if (typeof node.key === "string") {
      for (const match of findSecretShapes(node.key, shapes)) matches.push({ ...match, path: pathOf(node), inKey: true });
    }
    if (typeof node.value === "string") {
      for (const match of findSecretShapes(node.value, shapes)) matches.push({ ...match, path: pathOf(node), inKey: false });
      continue;
    }
    if (node.value === null || typeof node.value !== "object" || seen.has(node.value)) continue;
    seen.add(node.value);
    const entries: [string | number, unknown][] = Array.isArray(node.value) ? node.value.map((item, index) => [index, item]) : Object.entries(node.value);
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const [key, item] = entries[index] as [string | number, unknown];
      if (!skipped.has(key)) stack.push({ value: item, key, parent: node });
    }
  }
  return matches;
}

/** What goes under a key: nothing (0), each text (1), or each text and each number (2). */
type Level = 0 | 1 | 2;

/** The options of `redactValue`. */
export interface RedactValueOptions extends RedactShapeOptions, ValueScanOptions {
  /** The known secrets, as for `redactSecrets`. */
  readonly secrets?: readonly Secret[];
}

/**
 * This function gives a copy of a value with a mark in place of each secret in each text and in each key. Use it before
 * `JSON.stringify`, for a log record or the JSON output of a tool. A redaction of the JSON text can miss a secret after an
 * escape, and it can break the JSON.
 *
 * - Each text and each key goes through `redactSecrets` with `secrets`, and then through `redactSecretShapes` with `shapes`.
 * - A shape of `CONTEXT_SHAPES` reads the name before a value. So with `LOG_SHAPES`, each text and each number under a
 *   key with the name of a secret goes. A list or an object under that key has no text and no number after that.
 *   `contextShapes({ names })` adds names.
 * - A number goes when it is the full text of a known secret. Each other number, `true`, `false` and `null` stay.
 * - Two keys that become the same text get a number, so no field goes away.
 * - The copy has the form that `JSON.stringify` reads. A `Date`, a `URL` and each other object with `toJSON` gives its
 *   JSON value, and an instance of a class gives its fields. A cycle and a bigint stay, so `JSON.stringify` throws for them.
 *
 * @param value - The value, for example the result of a command.
 * @param options - The mark, the shapes, the known secrets, and the keys to keep with the values under them.
 * @returns The copy. A JSON value with no secret gives an equal value.
 */
export function redactValue(value: unknown, options: RedactValueOptions = {}): unknown {
  const { mark = "[secret]", shapes = SECRET_SHAPES, secrets = [], skipKeys } = options;
  const skipped = new Set(skipKeys);
  const passwords = new Set(secrets.map((secret) => (typeof secret === "string" ? secret : secret.password)));
  const clean = (text: string): string => redactSecretShapes(redactSecrets(text, secrets, { mark }), { mark, shapes });

  const finds = (key: string, item: string): boolean => findSecretShapes(`${key}=${item}`, shapes).some((match) => match.start === key.length + 1);
  /** The level of each key: a shape finds no value after this name (0), only a text (1), or also a number (2). */
  const levels = new Map<string, Level>();
  const levelOf = (key: string): Level => {
    let level = levels.get(key);
    if (level === undefined) {
      level = finds(key, "x") ? (finds(key, "1") ? 2 : 1) : 0;
      levels.set(key, level);
    }
    return level;
  };

  // The copies of the objects at each level. An object that comes two times at a level gets one copy.
  const copies = [new Map<object, unknown>(), new Map<object, unknown>(), new Map<object, unknown>()] as const;
  const work: { readonly from: object; readonly to: Record<string, unknown> | unknown[]; readonly level: Level }[] = [];
  const convert = (item: unknown, level: Level): unknown => {
    const plain = item instanceof String || item instanceof Number || item instanceof Boolean ? item.valueOf() : item;
    if (typeof plain === "string") return level > 0 && plain !== "" ? mark : clean(plain);
    if (typeof plain === "number" || typeof plain === "bigint") return level === 2 || passwords.has(String(plain)) ? mark : plain;
    // `JSON.stringify` leaves a function out. In the copy, a function with the name `toJSON` gives the original again.
    if (typeof plain === "function") return undefined;
    if (typeof plain !== "object" || plain === null) return plain;
    const to = Array.isArray(plain) ? [] : {};
    work.push({ from: plain, to, level });
    return to;
  };
  const copyOf = (key: string, item: unknown, level: Level): unknown => {
    if ((typeof item !== "object" && typeof item !== "function") || item === null) return convert(item, level);
    const known = copies[level];
    if (known.has(item)) return known.get(item);
    const { toJSON } = item as { readonly toJSON?: unknown };
    const copy = convert(typeof toJSON === "function" ? toJSON.call(item, key) : item, level);
    known.set(item, copy);
    return copy;
  };

  const result = copyOf("", value, 0);
  for (let next = work.pop(); next !== undefined; next = work.pop()) {
    const { from, to, level } = next;
    if (Array.isArray(to)) {
      for (const [index, item] of (from as unknown[]).entries()) to.push(copyOf(String(index), item, level));
      continue;
    }
    for (const [key, item] of Object.entries(from)) {
      const isKept = skipped.has(key);
      const base = isKept ? key : clean(key);
      let name = base;
      // Only a key that changes can be equal to a different key of the object.
      for (let count = 2; name !== key && (Object.hasOwn(to, name) || Object.hasOwn(from, name)); count += 1) name = `${base} ${count}`;
      const copy = isKept ? item : copyOf(key, item, Math.max(level, levelOf(key)) as Level);
      // An assignment to `__proto__` makes no field.
      Object.defineProperty(to, name, { value: copy, configurable: true, enumerable: true, writable: true });
    }
  }
  return result;
}
