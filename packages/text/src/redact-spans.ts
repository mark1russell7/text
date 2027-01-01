/**
 * This module puts a mark in place of spans of a text. The modules of the entry `./redact` share it.
 */

/** The options of `redactSecrets`. */
export interface RedactOptions {
  /** The text in place of each secret. The default is `[secret]`. */
  readonly mark?: string | undefined;
}

/** The span of a part of a text to remove. */
export interface Span {
  readonly start: number;
  readonly end: number;
}

/** This function puts the mark in place of each span. The spans are in the order of their start. Spans that overlap give one mark. */
export function maskSpans(text: string, spans: readonly Span[], mark: string): string {
  let out = "";
  let at = 0;
  for (const { start, end } of spans) {
    if (end <= at) continue;
    if (start >= at) out += `${text.slice(at, start)}${mark}`;
    at = end;
  }
  return out + text.slice(at);
}
