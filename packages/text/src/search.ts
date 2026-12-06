/**
 * This module has a word search of plain text. A text agrees with a search when the text has each word of the search,
 * in any order. The case of the letters is not significant.
 *
 * The module also has a ranked search: the words of a text (`searchWords`), TF-IDF weights and the cosine similarity.
 * `rankDocuments` puts the documents of a corpus in order for a query. `rankerOf` does this for many queries on one corpus.
 * Each function has no I/O.
 */

/** The small final sigma. Unicode case folding changes it to the small sigma, so a word agrees in each position. */
const FINAL_SIGMA = /ς/gu;

/**
 * This function gives the search key of a text. `wordSearch` compares the keys of texts. The function does these steps:
 *
 * 1. It applies the Unicode normalization NFKC. Thus the ligature "ﬁ" agrees with "fi", and full-width letters agree
 *    with ASCII letters.
 * 2. It applies the full lower case, then the full upper case, then the full lower case. Thus "ß", "ẞ" and "SS" give
 *    "ss".
 * 3. It changes the small final sigma "ς" to "σ", as Unicode case folding does.
 * 4. It applies NFKC again.
 *
 * The steps use no rules of a locale. Thus the Turkish "İ" gives "i" with a combining dot above (U+0307), and the
 * Turkish "ı" gives "i". The key of a key is the same key. Accents stay, so "é" does not agree with "e".
 *
 * @param text - The plain text.
 * @returns The search key of the text.
 */
export function searchKey(text: string): string {
  return text.normalize("NFKC").toLowerCase().toUpperCase().toLowerCase().replace(FINAL_SIGMA, "σ").normalize("NFKC");
}

/** A run of characters that are not letters, marks or digits. */
const NOT_A_WORD = /[^\p{L}\p{M}\p{N}]+/u;

/**
 * This function gives the match key of a name, for example the name of an organization. Two spellings of one name give
 * one key. The function does these steps:
 *
 * 1. It makes the search key of the name with `searchKey`.
 * 2. It splits the key at each run of characters that are not letters, marks or digits. Thus punctuation and white space
 *    are not significant.
 * 3. It joins the words with the separator. The default separator is one space.
 *
 * Thus "ACME, Inc." and "acme inc" give "acme inc". With the separator "", "Inc Ransom" and "IncRansom" give "incransom".
 * A name with no letters and no digits gives "". The marks stay, so the dot of the Turkish "İ" does not split a word.
 *
 * @param text - The name.
 * @param separator - The text between two words of the key.
 * @returns The match key of the name.
 */
export function matchKey(text: string, separator = " "): string {
  return searchKey(text)
    .split(NOT_A_WORD)
    .filter((word) => word !== "")
    .join(separator);
}

/**
 * This function gives the test of a search. The function makes the key of the search with `searchKey`. Then it splits
 * the key into words at each run of white space, the class `\s` of a regular expression.
 *
 * The test tells if the key of a text contains each word, in any order. A word can be a part of a longer word, so the
 * search "art" finds "Party". A search with no words agrees with each text.
 *
 * @param query - The search, as a person types it.
 * @returns The test of a text.
 */
export function wordSearch(query: string): (text: string) => boolean {
  const words = searchKey(query)
    .split(/\s+/u)
    .filter((word) => word !== "");
  return (text) => words.length === 0 || words.every((word) => searchKey(text).includes(word));
}

/**
 * This function gives the edit distance of two texts: the least count of edits that change `a` into `b`.
 *
 * - An edit inserts, removes or changes one code point, or swaps two adjacent code points. This distance is the optimal
 *   string alignment distance, a restricted form of the Damerau-Levenshtein distance. Thus a part of the text that
 *   a swap moved is not edited again.
 * - The function counts code points, so a character outside the Basic Multilingual Plane counts as one.
 * - The function compares the texts as they are. For a search that ignores case, give the keys of `searchKey`.
 * - With `limit`, the function stops when the distance is above `limit`, and gives `limit + 1`.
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
    row[0] = i;
    let least = i;
    for (let j = 1; j <= y.length; j++) {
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

/** The options of `searchWords`. Each option is a rule of the caller, for example a list of stop words of a language. */
export interface WordOptions {
  /** The words that do not go in, as search keys. */
  readonly stop?: ReadonlySet<string>;
  /** The test of a word after the stop words. A word goes in only when the test gives true. */
  readonly keep?: (word: string) => boolean;
  /** The change of a word that goes in, for example a cut of a plural ending. */
  readonly stem?: (word: string) => string;
}

/** The word segmenter of `searchWords`. A segmenter is costly to make, so the module makes it one time, at the first use. */
let wordSegmenter: Intl.Segmenter | undefined;

/**
 * This function gives the words of a text, in their order, for a ranked search. The function does these steps:
 *
 * 1. It makes the search key of the text with `searchKey`.
 * 2. It divides the key into word segments with `Intl.Segmenter` (Unicode Standard Annex 29). It keeps only the segments
 *    that are words or numbers, not spaces or punctuation.
 * 3. It removes each word of `options.stop`, then each word that `options.keep` refuses.
 * 4. It applies `options.stem` to each word that stays.
 *
 * @param text - The plain text.
 * @param options - The rules of the caller. With no options, each word goes in with no change.
 * @returns The words of the text.
 */
export function searchWords(text: string, options: WordOptions = {}): string[] {
  const out: string[] = [];
  wordSegmenter ??= new Intl.Segmenter("en", { granularity: "word" });
  for (const segment of wordSegmenter.segment(searchKey(text))) {
    if (!segment.isWordLike) continue;
    const word = segment.segment;
    if (options.stop?.has(word) || (options.keep && !options.keep(word))) continue;
    out.push(options.stem ? options.stem(word) : word);
  }
  return out;
}

/**
 * The two forms of the inverse document frequency (IDF) of a term. N is the count of documents, and df is the count of
 * the documents that have the term.
 *
 * - `plain` is ln(N / df). A term in each document has the weight 0, so it does not change a rank.
 * - `smooth` is ln((N + 1) / (df + 1)) + 1, as scikit-learn computes it. Each term has a weight of 1 or more.
 */
export type IdfForm = "plain" | "smooth";

/**
 * This function gives the inverse document frequency of each term of a corpus. A document is a list of words, for
 * example from `searchWords`. A term counts one time in each document that has it.
 *
 * The weight of a term depends only on N and on its df. Thus the order of the documents does not change a weight.
 *
 * @param documents - The corpus.
 * @param form - The form of the IDF. The default is `plain`.
 * @returns The IDF of each term of the corpus.
 */
export function inverseDocumentFrequency(documents: readonly (readonly string[])[], form: IdfForm = "plain"): Map<string, number> {
  const df = new Map<string, number>();
  for (const document of documents) for (const term of new Set(document)) df.set(term, (df.get(term) ?? 0) + 1);
  const n = documents.length;
  return new Map([...df].map(([term, count]) => [term, form === "plain" ? Math.log(n / count) : Math.log((n + 1) / (count + 1)) + 1]));
}

/**
 * This function gives the TF-IDF vector of a list of words, with a length of 1.
 *
 * - The weight of a term is (1 + ln(tf)) × idf, where tf is the count of the term in the list.
 * - A term with a weight of 0, or with no IDF, is not in the vector.
 * - A list with no term of weight above 0 gives an empty vector.
 *
 * @param words - The words of a document or of a query.
 * @param idf - The IDF of each term, from `inverseDocumentFrequency`.
 * @returns The weight of each term, divided by the Euclidean length of the vector.
 */
export function termVector(words: readonly string[], idf: ReadonlyMap<string, number>): Map<string, number> {
  const tf = new Map<string, number>();
  for (const word of words) tf.set(word, (tf.get(word) ?? 0) + 1);
  const vector = new Map<string, number>();
  let norm = 0;
  for (const [term, count] of tf) {
    const weight = (1 + Math.log(count)) * (idf.get(term) ?? 0);
    if (weight > 0) {
      vector.set(term, weight);
      norm += weight * weight;
    }
  }
  norm = Math.sqrt(norm);
  if (norm > 0) for (const [term, weight] of vector) vector.set(term, weight / norm);
  return vector;
}

/**
 * This function gives the cosine similarity of two vectors with a length of 1, from `termVector`. The similarity is the
 * sum of the products of the weights of each term in the two vectors. It is 0 when the vectors have no term in common.
 * The function clamps the sum to 0 to 1. Thus a vector with itself gives exactly 1, and not 1 plus a rounding error.
 *
 * @param a - The first vector.
 * @param b - The second vector.
 * @returns The similarity, from 0 to 1.
 */
export function cosineSimilarity(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): number {
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  let sum = 0;
  for (const [term, weight] of small) sum += weight * (large.get(term) ?? 0);
  return Math.min(1, Math.max(0, sum));
}

/** The score of one document of a corpus for a query. */
export interface DocumentScore {
  /** The position of the document in the corpus. */
  readonly index: number;
  /** The cosine similarity of the TF-IDF vectors of the document and of the query. */
  readonly score: number;
}

/**
 * This function ranks the documents of a corpus for a query with TF-IDF and the cosine similarity. It has no I/O.
 *
 * - The IDF comes from the corpus only. A term of the query that is not in the corpus has no weight.
 * - The result has one score for each document, from the best to the worst. A tie keeps the order of the corpus.
 * - The score of a document does not change when the order of the other documents changes.
 *
 * @param corpus - The documents, each as a list of words.
 * @param query - The words of the query.
 * @param form - The form of the IDF. The default is `plain`.
 * @returns The score of each document, best first.
 */
export function rankDocuments(corpus: readonly (readonly string[])[], query: readonly string[], form: IdfForm = "plain"): DocumentScore[] {
  return rankerOf(corpus, form)(query);
}

/**
 * This function makes a ranker for one corpus. It computes the IDF and the vector of each document one time. It has no I/O.
 *
 * - For each query, the ranker gives the same scores as `rankDocuments(corpus, query, form)`.
 * - A query costs one vector and one cosine for each document. Use the ranker when many queries search one corpus.
 * - The ranker keeps the vectors of the corpus at the time of the call. A later change of the corpus does not change it.
 *
 * @param corpus - The documents, each as a list of words.
 * @param form - The form of the IDF. The default is `plain`.
 * @returns A function that gives the score of each document for a query, best first.
 */
export function rankerOf(corpus: readonly (readonly string[])[], form: IdfForm = "plain"): (query: readonly string[]) => DocumentScore[] {
  const idf = inverseDocumentFrequency(corpus, form);
  const vectors = corpus.map((document) => termVector(document, idf));
  return (query) => {
    const q = termVector(query, idf);
    return vectors.map((vector, index) => ({ index, score: cosineSimilarity(q, vector) })).sort((a, b) => b.score - a.score);
  };
}
