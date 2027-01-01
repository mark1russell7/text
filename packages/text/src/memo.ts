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
  readonly max?: number | undefined;
}

/** A function of a text that keeps its values. */
export interface TextMemo<T> {
  (text: string): T;
  /** This function gives the count of the texts that have a kept value. */
  readonly size: () => number;
}

/** A kept value of a memo, with its text and its neighbours in the order of the last use. */
interface Kept<T> {
  text: string;
  value: T;
  older: Kept<T> | undefined;
  newer: Kept<T> | undefined;
}

/**
 * This function gives `make` with a memory of its values by text. Use it for a slow function that gets the same texts again.
 * An example is the search words of a record that a page shows many times.
 *
 * - Give a pure function: the value depends only on the text. The memo then gives the same value as the function.
 * - The memo keeps `max` texts. When it is full, the text with the oldest use goes out first. The time of a call does not grow with `max`.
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
  // The values are in a list by their last use. The first key of a Map is not cheap: each deleted key before it costs a step.
  const kept = new Map<string, Kept<T>>();
  let oldest: Kept<T> | undefined;
  let newest: Kept<T> | undefined;
  const take = ({ older, newer }: Kept<T>): void => {
    if (older === undefined) oldest = newer;
    else older.newer = newer;
    if (newer === undefined) newest = older;
    else newer.older = older;
  };
  const read = (text: string): T => {
    const known = kept.get(text);
    const value = known === undefined ? make(text) : known.value;
    // The function `make` can call the memo with the same text, so the text can have a value now.
    let entry = known ?? kept.get(text);
    if (entry === undefined && kept.size >= max && oldest !== undefined) {
      // The entry with the oldest use holds the new text. Thus a full memo makes no new object.
      entry = oldest;
      kept.delete(entry.text);
    }
    if (entry === undefined) entry = { text, value, older: undefined, newer: undefined };
    else take(entry);
    entry.text = text;
    entry.value = value;
    entry.older = newest;
    entry.newer = undefined;
    if (newest === undefined) oldest = entry;
    else newest.newer = entry;
    newest = entry;
    kept.set(text, entry);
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
