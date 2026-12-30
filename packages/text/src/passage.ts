/**
 * This module finds a passage in a text, for example a quote in the text of its source. The key of a text
 * (`passageKey`) makes the case, the quote marks, the dashes and the white space not significant. `findPassage` gives
 * the span of the passage in the text, and `passageFinder` does this for many passages of one text. `splitPassages`
 * divides a long text into passages of a limit of words. Each function has no I/O.
 */

import { searchKey } from "./search.ts";

/** The quote marks that `passageKey` changes to the apostrophe: the single quotes, the low and the reversed single quotes, and the prime. */
const SINGLE_QUOTES = /[\u2018\u2019\u201A\u201B\u2032\u02BC]/gu;
/** The quote marks that `passageKey` changes to the double quote: the double quotes, the low and the reversed double quotes and the guillemets. NFKC changes a double prime to two primes. */
const DOUBLE_QUOTES = /[\u201C\u201D\u201E\u201F\u00AB\u00BB]/gu;
/** The dashes that `passageKey` changes to the hyphen-minus. They are the hyphen, the non-breaking hyphen, the figure dash, the en dash and the em dash, the bar and the minus sign. */
const DASHES = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/gu;
/** The characters with no width that `passageKey` removes: the soft hyphen, the zero-width space, the joiners and the byte order mark. */
const NO_WIDTH = /[\u00AD\u200B\u200C\u200D\u2060\uFEFF]/gu;
/** A grapheme of white space only. */
const SPACE = /^\s+$/u;

/** The grapheme segmenter of `passageKey` and `findPassage`. The module makes it one time, at the first use. */
let graphemeSegmenter: Intl.Segmenter | undefined;

/** This function gives the key of one grapheme. A grapheme of white space gives one space. */
function graphemeKey(segment: string): string {
  // A joiner is a part of the grapheme before it, so the test of white space comes after the removal.
  const clean = segment.replace(NO_WIDTH, "");
  return SPACE.test(clean) ? " " : searchKey(clean).replace(SINGLE_QUOTES, "'").replace(DOUBLE_QUOTES, '"').replace(DASHES, "-");
}

/** The keys of the code units that `isPlain` accepts, by code unit. The function `graphemeKey` is slow. */
const plainKeys: string[] = [];

/**
 * This function tells if a code unit is plain. The Latin letters, the digits, the punctuation and the white space are plain.
 * The dashes and the quote marks from U+2010 to U+2027 are plain too. Two adjacent plain code units are always in two graphemes (Unicode Standard Annex 29).
 * A carriage return is not plain, because it makes one grapheme with a line feed. The marks start at U+0300.
 */
const isPlain = (unit: number): boolean => (unit < 0x300 && unit !== 13) || (unit >= 0x2010 && unit <= 0x2027);

/**
 * This function reads the graphemes of a text from `from`. It gives the key of each one to `visit`, with its start and its
 * end in the text. It stops when `visit` gives `true`. A grapheme that adds nothing to the key gets no visit.
 *
 * The time is linear in the length of the text. The segmenter reads only the parts of the text that are not plain, because
 * it is slow. `spaced` tells if a white space at `from` adds nothing: at the start of a key, and after a space of the key.
 */
function readKey(text: string, from: number, spaced: boolean, visit: (part: string, start: number, end: number) => boolean): void {
  let isAfterSpace = spaced;
  for (let start = from, end = from; start < text.length; start = end) {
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
    graphemeSegmenter ??= new Intl.Segmenter("en", { granularity: "grapheme" });
    for (const { segment, index } of graphemeSegmenter.segment(text.slice(start, end))) {
      const part = graphemeKey(segment);
      if (part === "" || (isAfterSpace && part === " ")) continue;
      isAfterSpace = part.endsWith(" ");
      if (visit(part, start + index, start + index + segment.length)) return;
    }
  }
}

/** The count of the parts of a key from one known place in the text to the next one. A part has one unit or more. */
const PLACE_STEP = 4096;

/**
 * This function gives the key of a text, with the space at its end. It gives a unit of the key and its place in the
 * text to `mark`, one time in each `PLACE_STEP` parts. A place for each part takes more time than the key.
 *
 * It adds the key in chunks. A string that grows by one character at a time makes an object for each character. Then a long
 * text takes more time for each character than a short text.
 */
function keyOf(text: string, mark?: (unit: number, place: number) => void): string {
  let key = "";
  let chunk: string[] = [];
  readKey(text, 0, true, (part, start) => {
    if (chunk.length >= PLACE_STEP) {
      key += chunk.join("");
      chunk = [];
      mark?.(key.length, start);
    }
    chunk.push(part);
    return false;
  });
  return key + chunk.join("");
}

/**
 * This function gives the key of a text for a passage search. `findPassage` compares the keys of two texts. The function
 * does these steps on each grapheme of the text:
 *
 * 1. It removes the characters with no width: the soft hyphen, the zero-width space, the joiners and the byte order mark.
 * 2. It applies `searchKey`. Thus the case of the letters and the NFKC forms are not significant.
 * 3. It changes each curly or low quote mark and each prime to the apostrophe or to the double quote. It changes each dash and the minus sign to the hyphen-minus.
 * 4. It changes each run of white space to one space, and it removes the white space at the start and at the end.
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
    readKey(text, places[step]!, unit === 0 || key.charAt(unit - 1) === " ", (part, start, end) => {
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
  readonly maxWords?: number;
  /** The words that a cut of a long paragraph repeats from the passage before it: a whole number from 0 to `maxWords` - 1. The default is 0. */
  readonly overlapWords?: number;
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

/** A word of `splitPassages`: a run of characters that are not white space. */
const WORD = /\S+/gu;
/** A blank line: a line break, white space with no line break, and a second line break. It separates two paragraphs. */
const BLANK_LINE = /\n[^\S\n]*\n/u;

/** This function checks that a value is a whole number from `min` to `max`. */
function checkWhole(name: string, value: number, min: number, max: number): void {
  if (!(Number.isInteger(value) && value >= min && value <= max)) throw new RangeError(`splitPassages: ${name} is ${String(value)}. It must be a whole number from ${String(min)} to ${String(max)}.`);
}

/**
 * This function divides a text into passages of at most `maxWords` words, for example the parts of a source for a search. It has no I/O.
 *
 * - A word is a run of characters that are not white space. A blank line separates two paragraphs.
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
  const paragraphs: { start: number; end: number }[][] = [];
  let last = -1;
  for (const match of text.matchAll(WORD)) {
    const start = match.index;
    const word = { start, end: start + match[0].length };
    const current = paragraphs.at(-1);
    if (current === undefined || BLANK_LINE.test(text.slice(last, start).replace(/\r/gu, ""))) paragraphs.push([word]);
    else current.push(word);
    last = word.end;
  }
  const out: TextPassage[] = [];
  const emit = (words: readonly { start: number; end: number }[]): void => {
    const first = words[0];
    const end = words.at(-1);
    if (first === undefined || end === undefined) return;
    out.push({ index: out.length, start: first.start, end: end.end, text: text.slice(first.start, end.end), words: words.length });
  };
  let held: { start: number; end: number }[] = [];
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
      held.push(...paragraph);
    } else {
      emit(held);
      held = [...paragraph];
    }
  }
  emit(held);
  return out;
}
