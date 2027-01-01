/**
 * This module has a word index of many documents: a ranked search by words that changes one document at a time.
 *
 * - A document is an id, a group and the count of each of its words. A caller can search some groups only.
 * - A change of one document costs the words of that document, not a new index.
 * - The words of a text are the runs of letters, marks and digits of its search key (`matchKey` of the entry `./search`).
 *   Thus "index.html" is two words, and each of them finds it. A text of a script with no spaces, for example Chinese, also gets the word
 *   segments of `searchWords`.
 * - A document agrees with a search when it has each word of the search. A word of the search with two or more characters also agrees with
 *   each word that starts with it. Thus "deplo" finds "deploy" while the reader types.
 * - The rank is the BM25 score (`bm25Rank` of the entry `./bm25`). Each word of the search counts two times.
 *   The first time, it is the exact word. The second time, it is the set of the words that start with it. Thus the exact word comes before a longer word.
 * - The number of documents, their mean length and the count of each word come only from the documents that the caller searches.
 *   Thus a group that a reader does not see does not change the rank of that reader.
 * - With `near`, a word of the search also agrees with a word that is at most `typoEdits` edits from it (entry `./typo`).
 *   Give `near` to `markRanges`, `termsIn` and `snippetOf` too. Then such a word also has its mark.
 * - `markRanges` and `snippetOf` give the marks of a hit and a short part of a field around its first mark.
 * - This module has no I/O.
 */
import { BM25_B, BM25_FORMAT, BM25_K1, bm25Rank, type Bm25Index } from "./bm25.ts";
import { UNSPACED } from "./scripts.ts";
import { matchKey, searchKey, searchWords } from "./search.ts";
import { segmenterOf } from "./segments.ts";
import { editDistance, typoEdits } from "./typo.ts";

/** A word of the search with fewer characters agrees only with the same word. */
const PREFIX_MIN = 2;

/** The most occurrences of one word in one document that the index counts. A posting packs the document and this count in one number. */
const COUNT_MAX = 1023;
const COUNT_SPAN = COUNT_MAX + 1;

/** The index drops the postings of the removed documents when there are more than this number, and more than half of the live documents. */
const DEAD_MIN = 1000;

/** The default characters of a snippet before its first mark, when the field has more. */
export const SNIPPET_LEAD = 50;

/** The default most characters of a snippet. */
export const SNIPPET_MAX = 180;

/** The options of `markRanges` and `termsIn`. */
export interface AgreeOptions {
  /** True when a word with a typo also agrees, as in `WordSearchOptions.near`. Give it for the hits of a search with `near`. */
  readonly near?: boolean | undefined;
}

/** The options of `snippetOf`. */
export interface SnippetOptions extends AgreeOptions {
  /** The most characters of the snippet, with its two ellipses: 3 or more. The default is `SNIPPET_MAX`. */
  readonly max?: number | undefined;
  /**
   * The characters before the first mark, when the field has more: 0 or more. The default is `SNIPPET_LEAD`. The snippet uses at most one
   * third of `max` for it, so that the first mark fits.
   */
  readonly lead?: number | undefined;
}

/** A snippet: a short part of a field, and the ranges of its marks. */
export interface Snippet {
  readonly text: string;
  readonly marks: TextMark[];
}

/** A range of characters of a text: the start, and the end after the last character. */
export type TextMark = readonly [start: number, end: number];

const keyWords = (key: string): string[] => (key === "" ? [] : key.split(" "));

/** This function gives the words of a text, as search keys, in their order. */
export function textWords(text: string): string[] {
  // `searchWords` turns the signs of a trade mark and a service mark into letters, so a space takes their place first, as in `matchKey`
  if (UNSPACED.test(text)) return searchWords(text.replace(/[\u2122\u2120]/g, " ")).flatMap((word) => keyWords(matchKey(word)));
  return keyWords(matchKey(text));
}

/** This function gives the words of a search, each one time, in their order. It reads at most `max` characters. */
export function searchTerms(query: string, max: number): string[] {
  return [...new Set(textWords(query.slice(0, max)))];
}

/** This function tells if a word of a text agrees with a word of a search. It agrees when it is the same word or starts with it. */
export function wordAgrees(word: string, term: string): boolean {
  return word === term || (term.length >= PREFIX_MIN && word.startsWith(term));
}

/** A surrogate. A character outside the Basic Multilingual Plane has two of them. */
const SURROGATE = /[\ud800-\udfff]/;

/** This function tells if a word is at most `edits` edits from a term. The lengths refuse most words before the edit distance. */
function isNear(word: string, term: string, edits: number): boolean {
  if (edits === 0) return false;
  const more = Math.abs(word.length - term.length);
  // One edit adds one code point, and that is at most two code units.
  if (more > edits && (more > 2 * edits || !(SURROGATE.test(word) || SURROGATE.test(term)))) return false;
  return editDistance(term, word, edits) <= edits;
}

/** This function gives the test of a word of a text for each word of a search, with the option `near`. */
function agreementOf(terms: readonly string[], { near }: AgreeOptions): (word: string, at: number) => boolean {
  const edits = terms.map((term) => (near === true ? typoEdits(term) : 0));
  return (word, at) => wordAgrees(word, terms[at]!) || isNear(word, terms[at]!, edits[at]!);
}

/** One text of a document, with its weight: each word of the text counts `weight` times. */
export interface WeightedText {
  readonly text: string;
  readonly weight: number;
}

/** This function gives the count of each word of some texts, with their weights. */
export function wordCounts(texts: Iterable<WeightedText>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { text, weight } of texts) for (const word of textWords(text)) counts.set(word, (counts.get(word) ?? 0) + weight);
  return counts;
}

/** A word of a text. A character with no width in a word, for example a soft hyphen, is a part of it, because `searchKey` removes it. */
const WORD_RUN = /[\p{L}\p{M}\p{N}]+(?:[\u00AD\u200B-\u200D\u2060\uFEFF]+[\p{L}\p{M}\p{N}]+)*/gu;

/** This function gives the ranges of the words of a text that agree with a word of a search (`wordAgrees`), in their order. With `near`, a word with a typo agrees too. */
export function markRanges(text: string, terms: readonly string[], options: AgreeOptions = {}): TextMark[] {
  if (terms.length === 0 || text === "") return [];
  const marks: TextMark[] = [];
  const agrees = agreementOf(terms, options);
  const add = (start: number, word: string): void => {
    const key = searchKey(word);
    if (terms.some((_, at) => agrees(key, at))) marks.push([start, start + word.length]);
  };
  for (const run of text.matchAll(WORD_RUN)) {
    if (!UNSPACED.test(run[0])) add(run.index, run[0]);
    else for (const part of segmenterOf("word", "en").segment(run[0])) add(run.index + part.index, part.segment);
  }
  return marks;
}

/** This function counts the words of a search that a text has (`wordAgrees`). With `near`, a word with a typo agrees too. */
export function termsIn(text: string, terms: readonly string[], options: AgreeOptions = {}): number {
  if (text === "") return 0;
  const words = new Set(textWords(text));
  const agrees = agreementOf(terms, options);
  let count = 0;
  for (const at of terms.keys()) {
    for (const word of words) {
      if (agrees(word, at)) {
        count++;
        break;
      }
    }
  }
  return count;
}

/** A character of ASCII. Each place between two of them, but not between CR and LF, is an edge of a grapheme. */
const ASCII = /[\0-\x7f]/;

/** This function gives the grapheme that has a place of a text in it, or `undefined` when the place is an edge of a grapheme. */
function graphemeAround(text: string, at: number): { readonly start: number; readonly end: number } | undefined {
  if (at <= 0 || at >= text.length || (ASCII.test(text[at]!) && text[at] !== "\n" && ASCII.test(text[at - 1]!))) return undefined;
  const found = segmenterOf("grapheme").segment(text).containing(at)!;
  return found.index === at ? undefined : { start: found.index, end: found.index + found.segment.length };
}

/**
 * This function cuts a field around its first mark, at a white space, and gives the snippet with its marks.
 * A snippet has at most `max` characters. Each white space of the snippet becomes one space.
 * A cut with no white space near it keeps each grapheme whole, for example an emoji.
 *
 * @throws RangeError when `max` is less than 3 or `lead` is less than 0
 */
export function snippetOf(field: string, terms: readonly string[], options: SnippetOptions = {}): Snippet {
  const max = options.max ?? SNIPPET_MAX;
  const lead = options.lead ?? SNIPPET_LEAD;
  if (!Number.isInteger(max) || max < 3) throw new RangeError(`The most characters of a snippet must be an integer of 3 or more, not ${max}`);
  if (!Number.isInteger(lead) || lead < 0) throw new RangeError(`The lead of a snippet must be an integer of 0 or more, not ${lead}`);
  const first = markRanges(field, terms, options)[0];
  let start = first === undefined ? 0 : Math.max(0, first[0] - Math.min(lead, Math.floor(max / 3)));
  if (start > 0 && first !== undefined) {
    // The cut starts after the first white space at or after `start`, when that space comes before the first mark.
    const space = field.slice(start, first[0]).search(/\s/u);
    if (space >= 0) start += space + 1;
    start = Math.min(first[0], graphemeAround(field, start)?.end ?? start);
  }
  let end = Math.min(field.length, start + max - 2);
  if (end < field.length) {
    // The cut ends at the last white space before `end`, when that space comes after the first mark.
    const part = field.slice(start, end);
    let space = -1;
    for (let i = part.length - 1; i >= 0; i--) {
      if (/\s/u.test(part[i]!)) {
        space = start + i;
        break;
      }
    }
    if (space > start && (first === undefined || space >= first[1])) end = space;
    const edge = graphemeAround(field, end)?.start ?? end;
    // A grapheme that is longer than the snippet has no edge in it.
    if (edge > start) end = edge;
  }
  // Each white space becomes one space. The length stays, so the ranges of the cut part stay right.
  const cut = field.slice(start, end).replace(/\s/gu, " ");
  const text = `${start > 0 ? "…" : ""}${cut.trimEnd()}${end < field.length ? "…" : ""}`;
  return { text, marks: markRanges(text, terms, options) };
}

/** One document that agrees with a search. */
export interface WordHit {
  readonly id: string;
  readonly group: string;
  /** The BM25 score: more is a better agreement. */
  readonly score: number;
}

/** The part of the index that a search reads. */
export interface WordSearchOptions {
  /** This test tells if the search reads the documents of a group. Absent: each group. The index asks it one time for each group of a search. */
  readonly groups?: ((group: string) => boolean) | undefined;
  /** The ids of the documents that the search reads. Absent: each document. */
  readonly ids?: { has(id: string): boolean } | undefined;
  /** True when a word with a typo also agrees. */
  readonly near?: boolean | undefined;
}

interface Slot {
  readonly id: string;
  readonly group: string;
  /** The sum of the counts of the words. */
  readonly length: number;
}

/**
 * This function gives a new string with the characters of a word.
 * A word can be a slice of the text of its document, and a slice keeps the whole text in memory. The copy keeps only the word.
 */
const ownCopy = (word: string): string => JSON.parse(JSON.stringify(word)) as string;

/** The index of the words of many documents. The order of two documents with the same score is not fixed: the caller sorts them. */
export class WordIndex {
  /** The document of each slot. A removed document leaves `undefined` until the next compaction. */
  private slots: (Slot | undefined)[] = [];
  private readonly places = new Map<string, number>();
  /** The postings of each word. One posting is `slot * COUNT_SPAN + count`. */
  private readonly postings = new Map<string, number[]>();

  /** The number of documents. */
  get size(): number {
    return this.places.size;
  }

  /** The number of different words. */
  get words(): number {
    return this.postings.size;
  }

  /** This function tells if the index has a document. */
  has(id: string): boolean {
    return this.places.has(id);
  }

  /** This function gives the ids of the documents. */
  ids(): IterableIterator<string> {
    return this.places.keys();
  }

  /**
   * This function puts a document into the index, in place of the document with the same id. A word with a count of 0 or less is not in
   * the document. Each other count becomes a whole number of 1 or more.
   *
   * @throws RangeError when a count is not a finite number. The index then does not change.
   */
  set(id: string, group: string, counts: ReadonlyMap<string, number>): void {
    for (const [word, many] of counts) if (!Number.isFinite(many)) throw new RangeError(`WordIndex: the count of the word ${JSON.stringify(word)} is ${many}. It must be a finite number.`);
    this.delete(id);
    const slot = this.slots.length;
    let length = 0;
    for (const [word, many] of counts) {
      if (many <= 0) continue;
      const count = Math.max(1, Math.min(COUNT_MAX, Math.round(many)));
      length += count;
      const list = this.postings.get(word);
      if (list !== undefined) list.push(slot * COUNT_SPAN + count);
      else this.postings.set(ownCopy(word), [slot * COUNT_SPAN + count]);
    }
    this.slots.push({ id, group, length });
    this.places.set(id, slot);
  }

  /** This function removes a document. It tells if the index had it. */
  delete(id: string): boolean {
    const slot = this.places.get(id);
    if (slot === undefined) return false;
    this.places.delete(id);
    this.slots[slot] = undefined;
    const dead = this.slots.length - this.places.size;
    if (dead > DEAD_MIN && dead > this.places.size / 2) this.compact();
    return true;
  }

  /** This function drops the slots and the postings of the removed documents. */
  private compact(): void {
    const next = new Int32Array(this.slots.length).fill(-1);
    const slots: Slot[] = [];
    this.slots.forEach((slot, at) => {
      if (slot === undefined) return;
      next[at] = slots.length;
      this.places.set(slot.id, slots.length);
      slots.push(slot);
    });
    for (const [word, list] of this.postings) {
      const live: number[] = [];
      for (const posting of list) {
        const to = next[Math.floor(posting / COUNT_SPAN)]!;
        if (to >= 0) live.push(to * COUNT_SPAN + (posting % COUNT_SPAN));
      }
      if (live.length === 0) this.postings.delete(word);
      else this.postings.set(word, live);
    }
    this.slots = slots;
  }

  /** This function gives the words of the index that agree with each word of a search, without the word itself. */
  private others(terms: readonly string[], near: boolean): string[][] {
    const found = terms.map((): string[] => []);
    const edits = terms.map((term) => (near ? typoEdits(term) : 0));
    for (const word of this.postings.keys()) {
      for (let i = 0; i < terms.length; i++) {
        const term = terms[i]!;
        if (word === term) continue;
        if (wordAgrees(word, term)) found[i]!.push(word);
        else if (isNear(word, term, edits[i]!)) found[i]!.push(word);
      }
    }
    return found;
  }

  /** This function gives each document that agrees with each word of a search, the best score first. No words give no hit. `searched` is the number of documents that it read. */
  search(terms: readonly string[], options: WordSearchOptions = {}): { readonly hits: WordHit[]; readonly searched: number } {
    // The documents of this search, in a dense order: `dense` goes from a slot to its place in that order, or -1.
    const dense = new Int32Array(this.slots.length).fill(-1);
    const read: Slot[] = [];
    const lengths: number[] = [];
    const groups = new Map<string, boolean>();
    let total = 0;
    for (let at = 0; at < this.slots.length; at++) {
      const slot = this.slots[at];
      if (slot === undefined) continue;
      let passes = groups.get(slot.group);
      if (passes === undefined) groups.set(slot.group, (passes = options.groups?.(slot.group) ?? true));
      if (!passes || options.ids?.has(slot.id) === false) continue;
      dense[at] = read.length;
      read.push(slot);
      lengths.push(slot.length);
      total += slot.length;
    }
    const searched = read.length;
    if (terms.length === 0 || searched === 0) return { hits: [], searched };
    const agrees = new Uint16Array(searched);
    // The lists of the two parts of each word: `=` is the exact word, and `*` is the exact word and each other word that agrees.
    const lists = new Map<string, (readonly [number, number])[]>();
    const others = this.others(terms, options.near === true);
    for (const [i, term] of terms.entries()) {
      const counts = new Uint32Array(searched);
      const add = (word: string): void => {
        for (const posting of this.postings.get(word) ?? []) {
          const at = dense[Math.floor(posting / COUNT_SPAN)]!;
          if (at >= 0) counts[at]! += posting % COUNT_SPAN;
        }
      };
      const listed = (): (readonly [number, number])[] => {
        const list: (readonly [number, number])[] = [];
        for (let at = 0; at < searched; at++) if (counts[at]! > 0) list.push([at, counts[at]!]);
        return list;
      };
      add(term);
      lists.set(`=${term}`, listed());
      for (const word of others[i]!) add(word);
      const all = listed();
      lists.set(`*${term}`, all);
      if (all.length === 0) return { hits: [], searched };
      for (const [at] of all) agrees[at]!++;
    }
    const index: Bm25Index = { format: BM25_FORMAT, k1: BM25_K1, b: BM25_B, lengths, average: total / searched, postings: Object.fromEntries(lists) };
    const hits = bm25Rank(index, [...lists.keys()])
      .filter((one) => agrees[one.index] === terms.length)
      .map((one): WordHit => ({ id: read[one.index]!.id, group: read[one.index]!.group, score: one.score }));
    return { hits, searched };
  }
}
