/**
 * This module has the text and the first code of a thrown value with its causes. It is an entry of its own, so the root entry stays small.
 */

import { errorMessage } from "./error.ts";

/** The most causes that `errorChain` and `errorCode` read after the thrown value. */
export const ERROR_CHAIN_DEPTH = 5;

/** The most errors of an `AggregateError` that `errorChain` gives. */
const AGGREGATE_LIMIT = 3;

/** This function reads one field of a value. It gives `undefined` for a value that is not an object or for a getter that throws. */
function field(value: unknown, name: string): unknown {
  try {
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>)[name] : undefined;
  } catch {
    return undefined;
  }
}

/** This function gives the thrown value and each `cause` after it. It stops at the depth limit and at a value that it gave before. */
function* linksOf(error: unknown): Generator<unknown, void> {
  const seen = new Set<unknown>();
  let value = error;
  for (let depth = 0; depth <= ERROR_CHAIN_DEPTH && value !== undefined && value !== null && !seen.has(value); depth += 1) {
    seen.add(value);
    yield value;
    value = field(value, "cause");
  }
}

/** This function gives the message of a link. An empty message gives an empty text, because the code and the errors tell more than the name. */
const messageOf = (value: unknown): string => (field(value, "message") === "" ? "" : errorMessage(value));

/** This function gives the text of one link of a chain: its message, its `code` and the errors of an `AggregateError`. */
function linkText(value: unknown): string {
  const message = messageOf(value);
  const code = field(value, "code");
  const codeText = typeof code === "string" && code !== "" && !message.includes(code) ? code : "";
  const errors = field(value, "errors");
  const inner = Array.isArray(errors) ? errors.slice(0, AGGREGATE_LIMIT).map(messageOf).filter((text) => text !== "") : [];
  const parts = [message, codeText === "" ? "" : `(${codeText})`, inner.length === 0 ? "" : `[${inner.join(", ")}]`].filter((text) => text !== "");
  return parts.join(" ");
}

/**
 * This function gives the text of a thrown value and of each `cause` after it, for a log line. It does not throw.
 * The function `fetch` of Node.js throws `fetch failed`, and only its `cause` tells the fault, for example
 * `getaddrinfo ENOTFOUND` or a TLS error.
 *
 * - Each link gives its message, its text `code` when the message does not hold it, and at most 3 errors of an `AggregateError`.
 * - A link with an empty message gives its code and its errors. A chain with no text at all gives the name of the error.
 * - A colon and a space join the links. A link with the same text as the link before it does not repeat.
 * - The function reads at most `ERROR_CHAIN_DEPTH` causes, and it stops at a cause that it read before.
 *
 * @param error - The thrown value. It can be any value.
 * @returns The text of the value and of its causes.
 */
export function errorChain(error: unknown): string {
  try {
    const texts: string[] = [];
    for (const link of linksOf(error)) {
      const text = linkText(link);
      if (text !== "" && text !== texts.at(-1)) texts.push(text);
    }
    return texts.length === 0 ? errorMessage(error) : texts.join(": ");
  } catch {
    // Each step above catches its own faults. This catch is the last guard of the rule that the function does not throw.
    return errorMessage(error);
  }
}

/**
 * This function gives the first code of a thrown value and of each `cause` after it. It does not throw.
 * The function `fetch` of Node.js throws `fetch failed`, and only its `cause` has the code, for example `ECONNREFUSED`.
 *
 * - A code is a `code` field with a text that is not empty. The function goes past each other `code`, for example the number of a `DOMException`.
 * - The table `names` gives a code to an error that has only a name, for example `{ TimeoutError: "TIMEOUT" }`. In one link, it goes before the field `code`.
 * - The function reads the same links as `errorChain`: at most `ERROR_CHAIN_DEPTH` causes, and no cause two times.
 * - It does not read the errors of an `AggregateError`, because they are not causes.
 *
 * @param error - The thrown value. It can be any value.
 * @param names - The codes by the `name` of an error. The default is an empty table.
 * @returns The first code, or `undefined` for a chain with no code.
 */
export function errorCode(error: unknown, names: Readonly<Record<string, string>> = {}): string | undefined {
  for (const link of linksOf(error)) {
    const name = field(link, "name");
    const named = typeof name === "string" && Object.hasOwn(names, name) ? names[name] : "";
    const code = named || field(link, "code");
    if (typeof code === "string" && code !== "") return code;
  }
  return undefined;
}
