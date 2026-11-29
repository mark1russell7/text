/**
 * This module has the ranked search Okapi BM25. The index is plain data: a JSON copy of it gives the same ranks.
 * A document and a query are lists of words, for example from `searchWords` of the entry `./search`. Each function has no I/O.
 */

/** The format of a BM25 index. A change of the shape of the index changes the format. */
export const BM25_FORMAT = "bm25/1";

/** The parameters of BM25. */
export interface Bm25Options {
  /** The saturation of the count of a term: 0 or more. The default is 1.2. A count above approximately `k1` adds little. */
  readonly k1?: number;
  /** The effect of the length of a document: 0 to 1. The default is 0.75. With 0, the length has no effect. */
  readonly b?: number;
}

/** The BM25 score of one document of a corpus for a query. */
export interface Bm25Score {
  /** The position of the document in the corpus. */
  readonly index: number;
  /** The BM25 score: 0 or more, and 0 when the document has no term of the query. */
  readonly score: number;
}

/** A BM25 index of a corpus, as plain data. */
export interface Bm25Index {
  readonly format: typeof BM25_FORMAT;
  readonly k1: number;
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
  const k1 = options.k1 ?? 1.2;
  const b = options.b ?? 0.75;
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
 * @returns The score of each document, best first.
 */
export function bm25Rank(index: Bm25Index, query: readonly string[]): Bm25Score[] {
  const scores = index.lengths.map(() => 0);
  const n = index.lengths.length;
  for (const term of new Set(query)) {
    const list = Object.hasOwn(index.postings, term) ? index.postings[term] : undefined;
    if (list === undefined) continue;
    const weight = Math.log(1 + (n - list.length + 0.5) / (list.length + 0.5));
    for (const [document, count] of list) {
      const norm = 1 - index.b + (index.b * (index.lengths[document] ?? 0)) / index.average;
      scores[document] = (scores[document] ?? 0) + (weight * count * (index.k1 + 1)) / (count + index.k1 * norm);
    }
  }
  return scores.map((score, index) => ({ index, score })).sort((a, b) => b.score - a.score);
}
