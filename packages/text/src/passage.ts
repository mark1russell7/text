/**
 * This module finds a passage in a text, for example a quote in the text of its source. The key of a text
 * (`passageKey`) makes the case, the quote marks, the dashes and the white space not significant. `findPassage` gives
 * the span of the passage in the text, and `passageFinder` does this for many passages of one text. `splitPassages`
 * divides a long text into passages of a limit of words. Each function has no I/O.
 */

import { UNSPACED } from "./scripts.ts";
import { searchKey } from "./search.ts";
import { segmenterOf } from "./segments.ts";

/** The key of a grapheme of white space only. */
const SPACE = /^\s+$/u;

/** This function gives the key of one grapheme. A grapheme of white space gives one space, also with a joiner in it. */
function graphemeKey(segment: string): string {
  const key = searchKey(segment);
  return SPACE.test(key) ? " " : key;
}

/** The keys of the code units that `isPlain` accepts, by code unit. The function `graphemeKey` is slow. */
const plainKeys: string[] = [];

/**
 * This function tells if a code unit is plain. The Latin letters, the digits, the punctuation and the white space are plain.
 * The dashes and the quote marks from U+2010 to U+2027 are plain too. Two adjacent plain code units are always in two graphemes (Unicode Standard Annex 29).
 * A carriage return is not plain, because it makes one grapheme with a line feed. The marks start at U+0300.
 */
const isPlain = (unit: number): boolean => (unit < 0x300 && unit !== 13) || (unit >= 0x2010 && unit <= 0x2027);

/** The count of units of a text or a key from one known place in the text to the next one. */
const PLACE_STEP = 4096;

/**
 * A run of common characters: ASCII, the letters of Latin-1, the no-break space, the dashes, the quote marks and the ellipsis.
 * The key of a run is the keys of its characters in their order, because no two of them join in a normalization.
 */
const COMMON_RUN = /[\0-\x7F\xA0\xC0-\xFF\u2010-\u2015\u2018-\u201F\u2026]{1,4096}/uy;

/**
 * This function reads the graphemes of a text from `from`. It gives the key of each one to `visit`, with its start and its
 * end in the text. It stops when `visit` gives `true`. A grapheme that adds nothing to the key gets no visit.
 *
 * The time is linear in the length of the text. The segmenter reads only the parts of the text that are not plain, because
 * it is slow. `spaced` tells if a white space at `from` adds nothing: at the start of a key, and after a space of the key.
 * With `runs`, the function gives the key of a run of common characters to `visit` one time. This is some times faster.
 */
function readKey(text: string, from: number, spaced: boolean, runs: boolean, visit: (part: string, start: number, end: number) => boolean): void {
  let isAfterSpace = spaced;
  for (let start = from, end = from; start < text.length; start = end) {
    if (runs) {
      COMMON_RUN.lastIndex = start;
      const run = COMMON_RUN.exec(text)?.[0] ?? "";
      // The last character can be a part of a grapheme with the next one, for example with an accent.
      const length = start + run.length < text.length ? run.length - 1 : run.length;
      if (length > 0) {
        end = start + length;
        let part = searchKey(run.slice(0, length)).replace(/\s+/gu, " ");
        if (isAfterSpace && part.startsWith(" ")) part = part.slice(1);
        if (part === "") continue;
        isAfterSpace = part.endsWith(" ");
        if (visit(part, start, end)) return;
        continue;
      }
    }
    const first = text.charCodeAt(start);
    // The part ends between two plain code units, or at the end of the text.
    let last = isPlain(first);
    for (end = start + 1; end < text.length; end++) {
      const next = isPlain(text.charCodeAt(end));
      if (last && next) break;
      last = next;
    }
    if (last && end === start + 1) {
      const part = (plainKeys[first] ??= graphemeKey(text.charAt(start)));
      if (part === "" || (isAfterSpace && part === " ")) continue;
      isAfterSpace = part === " ";
      if (visit(part, start, end)) return;
      continue;
    }
    for (const { segment, index } of segmenterOf("grapheme").segment(text.slice(start, end))) {
      const part = graphemeKey(segment);
      if (part === "" || (isAfterSpace && part === " ")) continue;
      isAfterSpace = part.endsWith(" ");
      if (visit(part, start + index, start + index + segment.length)) return;
    }
  }
}

/**
 * This function gives the key of a text, with the space at its end. It gives a unit of the key and its place in the
 * text to `mark`, one time in each `PLACE_STEP` units or more. A place for each part takes more time than the key.
 *
 * It adds the key in chunks. A string that grows by one character at a time makes an object for each character. Then a long
 * text takes more time for each character than a short text.
 */
function keyOf(text: string, mark?: (unit: number, place: number) => void): string {
  let key = "";
  let chunk: string[] = [];
  let size = 0;
  readKey(text, 0, true, true, (part, start) => {
    if (size >= PLACE_STEP) {
      key += chunk.join("");
      chunk = [];
      size = 0;
      mark?.(key.length, start);
    }
    chunk.push(part);
    size += part.length;
    return false;
  });
  return key + chunk.join("");
}

/**
 * This function gives the key of a text for a passage search. `findPassage` compares the keys of two texts. The function
 * does these steps on each grapheme of the text:
 *
 * 1. It applies `searchKey`. Thus the case of the letters and the NFKC forms are not significant. The form of a quote mark or a
 *    dash and the characters with no width are not significant too.
 * 2. It changes each run of white space to one space, and it removes the white space at the start and at the end.
 *
 * Accents and punctuation stay. A hyphen at the end of a line stays, because the function cannot tell it from a real hyphen.
 *
 * @param text - The plain text.
 * @returns The key of the text.
 */
export function passageKey(text: string): string {
  const key = keyOf(text);
  return key.endsWith(" ") ? key.slice(0, -1) : key;
}

/** The place of a passage in a text, in UTF-16 code units. The passage is `text.slice(start, end)`. */
export interface PassageSpan {
  readonly start: number;
  readonly end: number;
}

/**
 * This function finds a passage in a text, for example a quote in the text of its source. It has no I/O.
 *
 * - The text holds the passage when the key of the text (`passageKey`) contains the key of the passage.
 * - The result is the first place, from the start of the first grapheme to the end of the last grapheme of the match.
 * - A passage can start or end inside a word, as in `wordSearch`. The caller tests the edges when a word must be whole.
 * - A passage with an empty key, for example only white space, gives `undefined`. It is not a match at 0.
 * - The time is linear in the length of the text. For many passages of one text, use `passageFinder`.
 *
 * @param text - The text to search, for example the text of a source.
 * @param passage - The passage, for example a quote.
 * @returns The span of the passage in the text, or `undefined` when the text does not hold it.
 */
export function findPassage(text: string, passage: string): PassageSpan | undefined {
  return passageFinder(text)(passage);
}

/**
 * This function gives the search of passages in one text, for example of each quote of one source. Each search gives the
 * result of `findPassage`. The function makes the key of the text one time, at the first search. It has no I/O.
 *
 * @example
 * ```ts
 * const find = passageFinder(source);
 * const missing = quotes.filter((quote) => find(quote) === undefined);
 * ```
 *
 * @param text - The text to search, for example the text of a source.
 * @returns A function that gives the span of a passage in the text, or `undefined` when the text does not hold it.
 */
export function passageFinder(text: string): (passage: string) => PassageSpan | undefined {
  let key: string | undefined;
  const units: number[] = [0];
  const places: number[] = [0];
  return (passage) => {
    const needle = passageKey(passage);
    if (needle === "") return undefined;
    key ??= keyOf(text, (unit, place) => {
      units.push(unit);
      places.push(place);
    });
    const at = key.indexOf(needle);
    if (at < 0) return undefined;
    // The step of a unit is at most its number divided by `PLACE_STEP`. A part of many units can move it back.
    let step = Math.min(units.length - 1, Math.floor(at / PLACE_STEP));
    while (units[step]! > at) step--;
    let unit = units[step]!;
    let from = 0;
    let to = 0;
    readKey(text, places[step]!, unit === 0 || key.charAt(unit - 1) === " ", false, (part, start, end) => {
      if (unit <= at) from = start;
      unit += part.length;
      to = end;
      return unit >= at + needle.length;
    });
    return { start: from, end: to };
  };
}

/** The options of `splitPassages`. */
export interface SplitOptions {
  /** The most words of one passage: a whole number of 1 or more. The default is 120. */
  readonly maxWords?: number | undefined;
  /** The words that a cut of a long paragraph repeats from the passage before it: a whole number from 0 to `maxWords` - 1. The default is 0. */
  readonly overlapWords?: number | undefined;
}

/** One passage of a text: its position in the list, its span in the text, its text and its count of words. */
export interface TextPassage {
  readonly index: number;
  /** The code unit of the start of the first word. */
  readonly start: number;
  /** The code unit after the end of the last word. */
  readonly end: number;
  /** The text from `start` to `end`, as it is in the text. */
  readonly text: string;
  readonly words: number;
}

/** A run of characters that are not white space. In a script with spaces, it is one word of `splitPassages`. */
const RUN = /\S+/gu;

/** The span of a word in a text. */
interface WordSpan {
  readonly start: number;
  readonly end: number;
}

/**
 * This function gives the words of a text for `splitPassages`. A run with a script that has no spaces gives the words of the segmenter.
 * The punctuation goes with the word before it, or with the first word of the run.
 */
function* wordSpans(text: string): Generator<WordSpan> {
  const spaced = !UNSPACED.test(text);
  for (const run of text.matchAll(RUN)) {
    const end = run.index + run[0].length;
    if (spaced || !UNSPACED.test(run[0])) {
      yield { start: run.index, end };
      continue;
    }
    let start = run.index;
    let found = false;
    for (const { index, isWordLike } of segmenterOf("word", "en").segment(run[0])) {
      if (isWordLike !== true) continue;
      if (found) {
        yield { start, end: run.index + index };
        start = run.index + index;
      }
      found = true;
    }
    yield { start, end };
  }
}
/** A blank line: a line break, white space with no line break, and a second line break. It separates two paragraphs. */
const BLANK_LINE = /\n[^\S\n]*\n/u;

/** This function checks that a value is a whole number from `min` to `max`. */
function checkWhole(name: string, value: number, min: number, max: number): void {
  if (!(Number.isInteger(value) && value >= min && value <= max)) throw new RangeError(`splitPassages: ${name} is ${String(value)}. It must be a whole number from ${String(min)} to ${String(max)}.`);
}

/**
 * This function divides a text into passages of at most `maxWords` words, for example the parts of a source for a search. It has no I/O.
 *
 * - A word is a run of characters that are not white space. Chinese, Japanese, Thai, Lao, Khmer and Burmese put no space between two
 *   words, so a run of them has the words of `Intl.Segmenter`. A long address or a block of Base64 is one word, with no limit of length.
 * - A blank line separates two paragraphs.
 * - The function puts whole paragraphs into one passage while the sum of their words is `maxWords` or less.
 * - It cuts a paragraph of more than `maxWords` words into windows of `maxWords` words. Each window after the first repeats `overlapWords` words.
 * - Each passage starts at a word and ends at a word. Its text is the span of the text, with the white space inside it.
 * - A text with no word gives an empty list.
 *
 * @param text - The plain text.
 * @param options - The most words of a passage, and the overlap of the windows of a long paragraph.
 * @returns The passages, in the order of the text.
 * @throws RangeError when `maxWords` or `overlapWords` is not a whole number in its range.
 */
export function splitPassages(text: string, options: SplitOptions = {}): TextPassage[] {
  const maxWords = options.maxWords ?? 120;
  const overlap = options.overlapWords ?? 0;
  checkWhole("maxWords", maxWords, 1, Number.MAX_SAFE_INTEGER);
  checkWhole("overlapWords", overlap, 0, maxWords - 1);
  const paragraphs: WordSpan[][] = [];
  let last = -1;
  for (const word of wordSpans(text)) {
    const current = paragraphs.at(-1);
    if (current === undefined || BLANK_LINE.test(text.slice(last, word.start).replace(/\r/gu, ""))) paragraphs.push([word]);
    else current.push(word);
    last = word.end;
  }
  const out: TextPassage[] = [];
  const emit = (words: readonly WordSpan[]): void => {
    const first = words[0];
    const end = words.at(-1);
    if (first === undefined || end === undefined) return;
    out.push({ index: out.length, start: first.start, end: end.end, text: text.slice(first.start, end.end), words: words.length });
  };
  let held: WordSpan[] = [];
  for (const paragraph of paragraphs) {
    if (paragraph.length > maxWords) {
      emit(held);
      held = [];
      for (let from = 0; ; from += maxWords - overlap) {
        const to = Math.min(from + maxWords, paragraph.length);
        emit(paragraph.slice(from, to));
        if (to === paragraph.length) break;
      }
    } else if (held.length + paragraph.length <= maxWords) {
      // A call with each word as an argument stops for a very long paragraph.
      for (const word of paragraph) held.push(word);
    } else {
      emit(held);
      held = [...paragraph];
    }
  }
  emit(held);
  return out;
}
