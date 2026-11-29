/**
 * This module has the text of a thrown value.
 */

/**
 * This function gives the text of a thrown value, for a log line or a message on a screen. It does not throw.
 *
 * - An object with a `message` text gives that text. The check reads the field, not `instanceof Error`, so an error
 *   from another realm (a `vm` context or an `iframe`) also gives its message.
 * - An `Error` with a `message` that is not a text gives `String(message)`. The brand check of
 *   `Object.prototype.toString` finds an `Error` of each realm.
 * - Each other value gives `String(value)`.
 * - When `String` throws, the function gives the tag of `Object.prototype.toString`, for example `[object Object]`.
 * - A revoked `Proxy` gives its `typeof` in brackets: `[object]`.
 *
 * @param error - The thrown value. It can be any value.
 * @returns The text of the value.
 */
export function errorMessage(error: unknown): string {
  try {
    if (typeof error === "object" && error !== null && "message" in error) {
      const message: unknown = error.message;
      if (typeof message === "string") return message;
      if (Object.prototype.toString.call(error) === "[object Error]") return String(message);
    }
    return String(error);
  } catch {
    // String() throws for an object with no prototype, for a toString that throws and for a message getter that throws.
    try {
      return Object.prototype.toString.call(error);
    } catch {
      // A revoked Proxy throws also here. The operator typeof never throws.
      return `[${typeof error}]`;
    }
  }
}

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

/** This function gives the text of one link of a chain: its message, its `code` and the errors of an `AggregateError`. */
function linkText(value: unknown): string {
  const message = errorMessage(value);
  const code = field(value, "code");
  const codeText = typeof code === "string" && code !== "" && !message.includes(code) ? code : "";
  const errors = field(value, "errors");
  const inner = Array.isArray(errors) ? errors.slice(0, AGGREGATE_LIMIT).map(errorMessage).filter((text) => text !== "") : [];
  const parts = [message, codeText === "" ? "" : `(${codeText})`, inner.length === 0 ? "" : `[${inner.join(", ")}]`].filter((text) => text !== "");
  return parts.join(" ");
}

/**
 * This function gives the text of a thrown value and of each `cause` after it, for a log line. It does not throw.
 * The function `fetch` of Node.js throws `fetch failed`, and only its `cause` tells the fault, for example
 * `getaddrinfo ENOTFOUND` or a TLS error.
 *
 * - Each link gives its message, its text `code` when the message does not hold it, and at most 3 errors of an `AggregateError`.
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
