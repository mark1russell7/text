/**
 * This module has the ranked search Okapi BM25. The index is plain data: a JSON copy of it gives the same ranks.
 * A document and a query are lists of words, for example from `searchWords` of the entry `./search`. `bm25RankTerms` also takes
 * the synonyms of a word with their weights, and the words that start with it. Each function has no I/O.
 */

import type { RankScore } from "./rank.ts";

/** The format of a BM25 index. A change of the shape of the index changes the format. */
export const BM25_FORMAT = "bm25/1";

/** The default of `k1`, the saturation of the count of a term. */
export const BM25_K1 = 1.2;

/** The default of `b`, the effect of the length of a document. */
export const BM25_B = 0.75;

/** The parameters of BM25. */
export interface Bm25Options {
  /** The saturation of the count of a term: 0 or more. The default is 1.2. A count above approximately `k1` adds little. */
  readonly k1?: number | undefined;
  /** The effect of the length of a document: 0 to 1. The default is 0.75. With 0, the length has no effect. */
  readonly b?: number | undefined;
}

/** The BM25 score of one document of a corpus for a query. It is 0 or more. It is 0 when the document has no term of the query. */
export type Bm25Score = RankScore;

/** The options of `bm25Rank`. */
export interface Bm25RankOptions {
  /** With `true`, the result has only the documents with a score above 0. Use it for a list of hits and for `fuseRanks`. The default is `false`. */
  readonly hits?: boolean | undefined;
  /** The most documents of the result: an integer of 0 or more. The default is each document. */
  readonly limit?: number | undefined;
}

/** A BM25 index of a corpus, as plain data. */
export interface Bm25Index {
  /** The format of the index: `BM25_FORMAT`. */
  readonly format: typeof BM25_FORMAT;
  /** The saturation of the count of a term that the index uses. */
  readonly k1: number;
  /** The effect of the length of a document that the index uses, from 0 to 1. */
  readonly b: number;
  /** The count of the words of each document, in the order of the corpus. */
  readonly lengths: readonly number[];
  /** The mean count of the words of a document. */
  readonly average: number;
  /** For each term, the position of each document that has it and the count of the term in that document, by position. */
  readonly postings: Readonly<Record<string, readonly (readonly [document: number, count: number])[]>>;
}

/**
 * This function makes the BM25 index of a corpus.
 *
 * @param corpus - The documents, each as a list of words.
 * @param options - The parameters `k1` and `b`.
 * @returns The index, as plain data.
 * @throws RangeError when `k1` is not a finite number of 0 or more, or `b` is not from 0 to 1.
 */
export function bm25Index(corpus: readonly (readonly string[])[], options: Bm25Options = {}): Bm25Index {
  const k1 = options.k1 ?? BM25_K1;
  const b = options.b ?? BM25_B;
  if (!(Number.isFinite(k1) && k1 >= 0)) throw new RangeError(`bm25Index: k1 is ${k1}. It must be a finite number of 0 or more.`);
  if (!(b >= 0 && b <= 1)) throw new RangeError(`bm25Index: b is ${b}. It must be from 0 to 1.`);
  const postings = new Map<string, [number, number][]>();
  corpus.forEach((words, document) => {
    const counts = new Map<string, number>();
    for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
    for (const [term, count] of counts) {
      const list = postings.get(term);
      if (list === undefined) postings.set(term, [[document, count]]);
      else list.push([document, count]);
    }
  });
  const lengths = corpus.map((words) => words.length);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  return { format: BM25_FORMAT, k1, b, lengths, average: lengths.length === 0 ? 0 : total / lengths.length, postings: Object.fromEntries(postings) };
}

/** The documents that have a term, each with the count of the term. */
type Postings = readonly (readonly [document: number, count: number])[];

const postingsOf = (index: Bm25Index, word: string): Postings => (Object.hasOwn(index.postings, word) ? (index.postings[word] ?? []) : []);

/** This function gives the BM25 score of a term to `add`, for each document of its postings. */
function eachScore(index: Bm25Index, list: Postings, add: (document: number, score: number) => void): void {
  const weight = Math.log(1 + (index.lengths.length - list.length + 0.5) / (list.length + 0.5));
  for (const [document, count] of list) {
    const norm = 1 - index.b + (index.b * (index.lengths[document] ?? 0)) / index.average;
    add(document, (weight * count * (index.k1 + 1)) / (count + index.k1 * norm));
  }
}

/** This function refuses an index of a different format, for example a JSON file of an old version. */
function checkFormat(index: Bm25Index, name: string): void {
  const format: unknown = index.format;
  if (format !== BM25_FORMAT) throw new RangeError(`${name}: the index has the format ${String(format)}, and this version reads ${BM25_FORMAT}. Make the index again.`);
}

/** This function gives the result of a rank function: the scores, the best first, with the options of the caller. */
function bestFirst(scores: readonly number[], { hits = false, limit = Infinity }: Bm25RankOptions, name: string): Bm25Score[] {
  if (!(limit === Infinity || (Number.isInteger(limit) && limit >= 0))) throw new RangeError(`${name}: limit is ${limit}. It must be an integer of 0 or more.`);
  const ranked: Bm25Score[] = [];
  for (const [index, score] of scores.entries()) if (!hits || score > 0) ranked.push({ index, score });
  ranked.sort((a, b) => b.score - a.score);
  return ranked.length > limit ? ranked.slice(0, limit) : ranked;
}

/**
 * This function ranks the documents of a BM25 index for a query.
 *
 * - The weight of a term is ln(1 + (N - df + 0.5) / (df + 0.5)), as Lucene computes it. N is the count of documents, and df the count with the term.
 * - The score of a document is the sum over the different terms of the query of weight × tf × (k1 + 1) / (tf + k1 × (1 - b + b × length / average)).
 * - A term two times in the query counts one time. A term that is not in the index adds 0.
 * - The result has one score for each document, from the best to the worst. A tie keeps the order of the corpus.
 *
 * @param index - The index, from `bm25Index` or from a JSON copy of it.
 * @param query - The words of the query.
 * @param options - Only the documents with a score above 0, and the most documents of the result.
 * @returns The score of each document, best first.
 * @throws RangeError when the index has a different format, or `limit` is not an integer of 0 or more.
 */
export function bm25Rank(index: Bm25Index, query: readonly string[], options: Bm25RankOptions = {}): Bm25Score[] {
  checkFormat(index, "bm25Rank");
  const scores = index.lengths.map(() => 0);
  for (const term of new Set(query)) {
    eachScore(index, postingsOf(index, term), (document, score) => {
      scores[document] = (scores[document] ?? 0) + score;
    });
  }
  return bestFirst(scores, options, "bm25Rank");
}

/** One word that agrees with a term of a query, with the weight of its score. */
export interface Bm25Form {
  readonly word: string;
  /** The factor of the score of the word: a finite number of 0 or more. The default is 1. A synonym usually has less. */
  readonly weight?: number | undefined;
}

/** A term of a query: the words that agree with it, for example a word and its synonyms. */
export type Bm25Term = readonly Bm25Form[];

/** The options for the longer words of a document that start with a word of the query. */
export interface Bm25Prefix {
  /** The part of its count that a longer word adds: a finite number of 0 or more. The default is 0.5. */
  readonly weight?: number | undefined;
  /** The least length of a word of the query that agrees with longer words, in code units: an integer of 1 or more. The default is 3. */
  readonly min?: number | undefined;
}

/** The options of `bm25RankTerms`. */
export interface Bm25TermOptions extends Bm25RankOptions {
  /** With this option, a word of the query also agrees with each longer word that starts with it. Thus "boot" finds "bootstrap". */
  readonly prefix?: Bm25Prefix | undefined;
}

/**
 * This function ranks the documents of a BM25 index for a query of terms with synonyms and starts of words.
 *
 * - The score of a word is the score of `bm25Rank` for that word. Each word has its own df, so a common synonym does not lower the
 *   weight of a rare word.
 * - A term adds the best score of its words, each multiplied by its weight. Thus two synonyms in one document do not count two times.
 * - With `prefix`, the tf of a word is its count and `prefix.weight` × the count of each longer word that starts with it. The df is the
 *   count of the documents with one or more of these words.
 * - The score of a document is the sum over the terms. A term two times in the query counts two times.
 *
 * @example
 * ```ts
 * const index = bm25Index([["delete", "file"], ["bootstrap", "median"]]);
 * bm25RankTerms(index, [[{ word: "remove" }, { word: "delete", weight: 0.5 }]])[0]?.index; // 0
 * bm25RankTerms(index, [[{ word: "boot" }]], { prefix: {} })[0]?.index; // 1
 * ```
 *
 * @param index - The index, from `bm25Index` or from a JSON copy of it.
 * @param terms - The terms of the query.
 * @param options - The option `prefix`, and the options of `bm25Rank`. Without `prefix`, only the same word agrees.
 * @returns The score of each document, best first. A tie keeps the order of the corpus.
 * @throws RangeError when a weight is not a finite number of 0 or more, or `prefix.min` is not an integer of 1 or more.
 *   It also throws one for an index of a different format and for a wrong `limit`.
 */
export function bm25RankTerms(index: Bm25Index, terms: readonly Bm25Term[], options: Bm25TermOptions = {}): Bm25Score[] {
  checkFormat(index, "bm25RankTerms");
  const checked = (weight: number): number => {
    if (weight >= 0 && weight < Infinity) return weight;
    throw new RangeError(`bm25RankTerms: a weight is ${weight}. It must be a finite number of 0 or more.`);
  };
  const { weight: share = 0.5, min = 3 } = options.prefix ?? { weight: 0 };
  if (!(Number.isInteger(min) && min >= 1)) throw new RangeError(`bm25RankTerms: prefix.min is ${min}. It must be an integer of 1 or more.`);
  const words = checked(share) > 0 ? Object.keys(index.postings) : [];
  const scores = index.lengths.map(() => 0);
  for (const term of terms) {
    const best = new Map<number, number>();
    for (const { word, weight = 1 } of term) {
      const factor = checked(weight);
      // The sum of whole counts is exact, so the order of the words in the index does not change a score.
      const more = new Map<number, number>();
      for (const longer of word.length < min ? [] : words) {
        if (longer === word || !longer.startsWith(word)) continue;
        for (const [document, count] of postingsOf(index, longer)) more.set(document, (more.get(document) ?? 0) + count);
      }
      const counts = new Map(postingsOf(index, word));
      for (const [document, count] of more) counts.set(document, (counts.get(document) ?? 0) + count * share);
      eachScore(index, [...counts], (document, score) => {
        best.set(document, Math.max(best.get(document) ?? 0, factor * score));
      });
    }
    for (const [document, score] of best) scores[document] = (scores[document] ?? 0) + score;
  }
  return bestFirst(scores, options, "bm25RankTerms");
}
