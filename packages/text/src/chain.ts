/**
 * This module has the text of a thrown value with its causes. It is an entry of its own, so the root entry stays small.
 */

import { errorMessage } from "./error.ts";

/** The most causes that `errorChain` reads after the thrown value. */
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
    const seen = new Set<unknown>();
    let value: unknown = error;
    for (let depth = 0; depth <= ERROR_CHAIN_DEPTH && value !== undefined && value !== null && !seen.has(value); depth += 1) {
      if (typeof value === "object" && value !== null) seen.add(value);
      const text = linkText(value);
      if (text !== "" && text !== texts.at(-1)) texts.push(text);
      value = field(value, "cause");
    }
    return texts.length === 0 ? errorMessage(error) : texts.join(": ");
  } catch {
    // Each step above catches its own faults. This catch is the last guard of the rule that the function does not throw.
    return errorMessage(error);
  }
}
