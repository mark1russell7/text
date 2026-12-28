/**
 * The entry `@mark1russell7/text/memo`: the memory of a function of a text. It imports `./length` for the cut by graphemes.
 * It is a separate entry, so the entry `./length` keeps its size.
 */
import { truncate } from "./length.ts";

/** The most texts that a memo keeps when the options give no limit. */
export const TEXT_MEMO_MAX = 20_000;

/** The options of `textMemo` and of `graphemeCut`. */
export interface TextMemoOptions {
  /** The most texts that the memo keeps, a positive whole number. The default is `TEXT_MEMO_MAX`. */
  readonly max?: number;
}

/** A function of a text that keeps its values. */
export interface TextMemo<T> {
  (text: string): T;
  /** This function gives the count of the texts that have a kept value. */
  readonly size: () => number;
}

/**
 * This function gives `make` with a memory of its values by text. Use it for a slow function that gets the same texts again.
 * An example is the search words of a record that a page shows many times.
 *
 * - Give a pure function: the value depends only on the text. The memo then gives the same value as the function.
 * - The memo keeps `max` texts. When it is full, the text with the oldest use goes out first.
 * - The limit counts texts, not bytes. Give a smaller limit for long texts or large values.
 * - The callers share a kept value. Give a value that no caller changes, for example a text or a read-only list.
 * - A call that throws keeps no value. The next call with the text starts the function again.
 *
 * @example
 * ```ts
 * const wordsOf = textMemo<readonly string[]>((text) => searchWords(text), { max: 1000 });
 * wordsOf("a title"); // starts the function
 * wordsOf("a title"); // gives the same list
 * ```
 *
 * @param make - The function of a text.
 * @param options - The limit of the memo.
 * @returns The function with its memory.
 * @throws RangeError when `max` is not a positive whole number.
 */
export function textMemo<T>(make: (text: string) => T, options: TextMemoOptions = {}): TextMemo<T> {
  const max = options.max ?? TEXT_MEMO_MAX;
  if (!Number.isSafeInteger(max) || max < 1) throw new RangeError(`The limit of the memo is ${String(max)}, not a positive whole number.`);
  // A Map gives its keys in the order of their addition, so the first key has the oldest use.
  const kept = new Map<string, T>();
  const read = (text: string): T => {
    const old = kept.get(text);
    const known = old !== undefined || kept.has(text);
    const value = known ? (old as T) : make(text);
    if (known) kept.delete(text);
    kept.set(text, value);
    if (kept.size > max) kept.delete(kept.keys().next().value as string);
    return value;
  };
  return Object.assign(read, { size: () => kept.size });
}

/**
 * This function gives a cut of a text at `length` graphemes that keeps its results. Each cut is the result of `truncate`
 * with the unit `grapheme`. The count of graphemes is slow, so use this cut for texts that a program shows again.
 *
 * A text with `length` code units or fewer has no more graphemes than that. It comes back with no count, and the memo
 * does not keep it.
 *
 * @param length - The most graphemes of a result, with the mark. It is an integer of 0 or more.
 * @param options - The limit of the memo.
 * @returns The function that cuts a text.
 * @throws RangeError when `length` is not an integer of 0 or more, or when the limit of the memo is not a positive whole number.
 */
export function graphemeCut(length: number, options: TextMemoOptions = {}): (text: string) => string {
  // A short text comes back with no cut, so this first cut is the check of `length`.
  truncate("", length, { unit: "grapheme" });
  const cut = textMemo((text) => truncate(text, length, { unit: "grapheme" }), options);
  return (text) => (text.length <= length ? text : cut(text));
}
