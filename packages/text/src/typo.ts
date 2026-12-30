/**
 * This module has a word search that forgives a typo. A word of a search agrees with a word of a text that is
 * one or two edits from it (`typoSearch`). The edits are those of the optimal string alignment distance (`editDistance`).
 * Each function has no I/O.
 */
import { searchKey, searchWords } from "./search.ts";

/**
 * This function gives the edit distance of two texts: the least count of edits that change `a` into `b`.
 *
 * - An edit inserts, removes or changes one code point, or swaps two adjacent code points. This distance is the optimal
 *   string alignment distance, a restricted form of the Damerau-Levenshtein distance. Thus a part of the text that
 *   a swap moved is not edited again.
 * - The function counts code points, so a character outside the Basic Multilingual Plane counts as one.
 * - The function compares the texts as they are. For a search that ignores case, give the keys of `searchKey`.
 * - With `limit`, the function stops when the distance is above `limit`, and gives `limit + 1`. It reads only the part
 *   of the table near the diagonal, so its time is the length of the texts times `limit`.
 *
 * @param a - The first text.
 * @param b - The second text.
 * @param limit - The highest distance of interest: an integer of 0 or more. The default has no limit.
 * @returns The distance, or `limit + 1` when the distance is above `limit`.
 * @throws RangeError when `limit` is not an integer of 0 or more.
 */
export function editDistance(a: string, b: string, limit: number = Number.POSITIVE_INFINITY): number {
  if (limit !== Number.POSITIVE_INFINITY && !(Number.isInteger(limit) && limit >= 0)) {
    throw new RangeError(`editDistance: the limit must be an integer of 0 or more, not ${limit}`);
  }
  const above = limit + 1;
  const s = Array.from(a);
  const t = Array.from(b);
  if (Math.abs(s.length - t.length) > limit) return above;
  // The same start and the same end of the two texts need no edit.
  let start = 0;
  while (start < s.length && start < t.length && s[start] === t[start]) start++;
  let endS = s.length;
  let endT = t.length;
  while (endS > start && endT > start && s[endS - 1] === t[endT - 1]) {
    endS--;
    endT--;
  }
  const x = s.slice(start, endS);
  const y = t.slice(start, endT);
  if (x.length === 0 || y.length === 0) {
    const rest = x.length + y.length;
    return rest <= limit ? rest : above;
  }
  // Three rows of the table: two rows before the row of the loop, for a swap, and the row of the loop.
  let before: number[] = new Array<number>(y.length + 1).fill(0);
  let last: number[] = Array.from({ length: y.length + 1 }, (_, j) => j);
  let row: number[] = new Array<number>(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    // A cell more than `limit` columns from the diagonal has a distance above the limit. The loop does not read it, and
    // the cell on each side of the band gets a value above the limit.
    const from = Math.max(1, i - limit);
    const to = Math.min(y.length, i + limit);
    let least = from === 1 ? i : above;
    row[from - 1] = least;
    if (to < y.length) row[to + 1] = above;
    for (let j = from; j <= to; j++) {
      let cell = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (x[i - 1] === y[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) cell = Math.min(cell, before[j - 2]! + 1);
      row[j] = cell;
      if (cell < least) least = cell;
    }
    // A row is at most one more than the row before it. Thus when each cell of a row is above the limit, the distance is too.
    if (least > limit) return above;
    [before, last, row] = [last, row, before];
  }
  const distance = last[y.length]!;
  return distance <= limit ? distance : above;
}

/** The options of `typoEdits` and `typoSearch`: the lengths of a word of a search that agree with one edit and with two edits. */
export interface TypoOptions {
  /** The least count of code points of a word that agrees with one edit. It is an integer of 1 or more. The default is 4. */
  readonly one?: number;
  /** The least count of code points of a word that agrees with two edits. It is an integer of 1 or more. The default is 8. */
  readonly two?: number;
}

/** This function gives a length of `TypoOptions`, or the default. It refuses a length that is not an integer of 1 or more. */
function typoLength(value: number | undefined, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  if (!(Number.isInteger(value) && value >= 1)) throw new RangeError(`typoEdits: the option ${name} must be an integer of 1 or more, not ${value}`);
  return value;
}

/**
 * This function gives the count of edits that a word of a search can have and still agree: 0, 1 or 2.
 * A short word agrees with no edit, because one edit of a short word gives many other words.
 *
 * @param word - The word of the search.
 * @param options - The least lengths for one edit and for two edits.
 * @returns 2 for a word of `two` code points or more, else 1 for a word of `one` code points or more, else 0.
 * @throws RangeError when an option is not an integer of 1 or more.
 */
export function typoEdits(word: string, options: TypoOptions = {}): number {
  const one = typoLength(options.one, 4, "one");
  const two = typoLength(options.two, 8, "two");
  const length = Array.from(word).length;
  return length >= two ? 2 : length >= one ? 1 : 0;
}

/**
 * This function gives the test of a search that forgives a typo. The function splits the search into words, as `wordSearch` does.
 *
 * - A word of the search agrees with a text when the key of the text contains it, as in `wordSearch`.
 * - Else the word agrees when a word of the text is at most `typoEdits` edits from it (`editDistance`). Thus "sketchbok" finds "Sketchbook".
 * - The test agrees with a text when each word of the search agrees, in any order. A search with no words agrees with each text.
 * - The words of a text come from `searchWords`. A caller that tests one text many times can give its words as the second argument.
 *
 * @param query - The search, as a person types it.
 * @param options - The least lengths of a word for one edit and for two edits.
 * @returns The test of a text, with the words of the text as an option.
 * @throws RangeError when an option is not an integer of 1 or more.
 */
export function typoSearch(query: string, options: TypoOptions = {}): (text: string, words?: readonly string[]) => boolean {
  const words = searchKey(query)
    .split(/\s+/u)
    .filter((word) => word !== "");
  const edits = words.map((word) => typoEdits(word, options));
  return (text, given) => {
    if (words.length === 0) return true;
    const key = searchKey(text);
    let textWords = given;
    return words.every((word, i) => {
      if (key.includes(word)) return true;
      const most = edits[i]!;
      if (most === 0) return false;
      textWords ??= searchWords(text);
      return textWords.some((other) => editDistance(word, other, most) <= most);
    });
  };
}
