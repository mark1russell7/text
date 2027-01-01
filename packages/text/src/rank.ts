/** This internal module has the one type of a score. The entries `./search`, `./bm25` and `./vector` export it. */

/** The score of one document of a rank. */
export interface RankScore {
  /** The position of the document in the corpus. */
  readonly index: number;
  /** The score: larger is better. */
  readonly score: number;
}
