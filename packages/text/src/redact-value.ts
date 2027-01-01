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
  /** The name of the field that holds the value, also through lists. It is undefined for an item with no name. */
  readonly name: string | undefined;
  /** The value takes the place of its object, so the walk read the key before. */
  readonly isKeyRead?: boolean;
}

function pathOf(node: WalkNode): (string | number)[] {
  const path: (string | number)[] = [];
  for (let at: WalkNode | undefined = node; at?.key !== undefined; at = at.parent) path.push(at.key);
  return path.reverse();
}

/** The fields of an `Error` that `Object.entries` does not give. */
const ERROR_FIELDS = ["message", "stack", "cause", "errors"];

/**
 * This function gives the entries of an object that a scan reads. An entry of a Map has its key when that is a text.
 * Other entries have their position, with the key and the value as a list. An object with no field, for example a `URL`, gives its JSON value with no key.
 */
function entriesOf(value: object): (readonly [string | number | undefined, unknown])[] {
  // `Array.from` also reads a hole of a list.
  if (Array.isArray(value)) return Array.from(value as unknown[], (item, index) => [index, item] as const);
  if (value instanceof Map) return [...value].map(([key, item], index) => (typeof key === "string" ? ([key, item] as const) : ([index, [key, item]] as const)));
  if (value instanceof Set) return [...value].map((item, index) => [index, item] as const);
  const entries = Object.entries(value);
  if (value instanceof Error) {
    const hidden = ERROR_FIELDS.filter((key) => Object.hasOwn(value, key) && !Object.prototype.propertyIsEnumerable.call(value, key));
    return [...hidden.map((key) => [key, value[key as keyof Error]] as const), ...entries];
  }
  if (entries.length > 0) return entries;
  try {
    return [[undefined, (value as { toJSON?(key: string): unknown }).toJSON?.("")]];
  } catch {
    // The scan goes on with the other values. An object that gives no JSON has no text to read.
    return [];
  }
}

/** The first character of a value that names the place of a secret, for example of `$TOKEN`. */
const PLACE_START = /^["']?([$<%{@/~.])/;

/** The options of `findSecretShapesInValue`. */
export interface ValueScanOptions {
  /**
   * The keys that the scan skips at each level of the value, with each value under them. Use it for a field that holds
   * bytes in Base64, for example a signature. Such a text can have the shape of a token, and no person wrote it.
   */
  readonly skipKeys?: readonly string[] | undefined;
}

/**
 * This function finds each match of each shape in each string of a value. The strings are the value itself, the items
 * of arrays, and the keys and the values of objects. Use it on a JSON document. A scan of the JSON text misses a token after an
 * escape, for example a token at the start of a line. The function examines each object one time, in the order of
 * the document.
 *
 * - It also reads a `Map`, a `Set`, and the message, the stack, the cause and the errors of an `Error`. A `URL` gives its `href`.
 * - A shape of `CONTEXT_SHAPES` or `REFUSE_SHAPES` also reads the name of a field. With these shapes, `{ password: "v" }` has
 *   a match for the full text of the field. A text in a list of that field is a match too.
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
  const stack: WalkNode[] = [{ value, key: undefined, parent: undefined, name: undefined }];
  /** The shape that finds a value after each name, for a text that starts as a place or not. */
  const named = new Map<string, string | undefined>();
  const shapeAfter = (name: string, text: string): string | undefined => {
    const probe = `${name}=${PLACE_START.exec(text)?.[1] ?? ""}x`;
    if (!named.has(probe)) named.set(probe, findSecretShapes(probe, shapes).find((match) => match.start === name.length + 1)?.shape);
    return named.get(probe);
  };
  while (stack.length > 0) {
    const node = stack.pop() as WalkNode;
    // A string key comes from an object. The index of an array is a number. The key comes before its value.
    if (typeof node.key === "string" && node.isKeyRead !== true) {
      for (const match of findSecretShapes(node.key, shapes)) matches.push({ ...match, path: pathOf(node), inKey: true });
    }
    if (typeof node.value === "string") {
      const shape = node.name === undefined || node.value === "" ? undefined : shapeAfter(node.name, node.value);
      if (shape !== undefined) matches.push({ shape, start: 0, end: node.value.length, path: pathOf(node), inKey: false });
      for (const match of findSecretShapes(node.value, shapes)) matches.push({ ...match, path: pathOf(node), inKey: false });
      continue;
    }
    if (node.value === null || typeof node.value !== "object" || seen.has(node.value)) continue;
    seen.add(node.value);
    const entries = entriesOf(node.value);
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const [key, item] = entries[index]!;
      // An item of a list keeps the name of the list. A value with no key takes the place of its object.
      if (key === undefined) stack.push({ ...node, value: item, isKeyRead: true });
      else if (!skipped.has(key)) stack.push({ value: item, key, parent: node, name: typeof key === "string" ? key : node.name });
    }
  }
  return matches;
}

/** What goes under a key: nothing (0), each text (1), or each text and each number (2). */
type Level = 0 | 1 | 2;

/** The options of `redactValue`. */
export interface RedactValueOptions extends RedactShapeOptions, ValueScanOptions {
  /** The known secrets, as for `redactSecrets`. */
  readonly secrets?: readonly Secret[] | undefined;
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
  // This call examines the list also when the value has no text. It gives an error for a secret that is not a text.
  redactSecrets("", secrets);
  // White space at the ends of a secret is not significant, as in `redactSecrets`. A number has none.
  const passwords = new Set(secrets.map((secret) => (typeof secret === "string" ? secret : secret.password).trim()));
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
