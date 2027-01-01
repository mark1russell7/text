/**
 * The entry `@mark1russell7/text/word-pairs`: how much two texts of a set have the same words. Use it to find two records
 * that say the same thing. It is a separate entry, so the entry `./bm25` keeps its size.
 */

import { bm25Index, bm25Rank } from "./bm25.ts";

/** The score of two texts by their words. */
export interface PairScore {
  /** The smaller direction, from 0 to 1. Two texts with the same words give 1. */
  readonly both: number;
  /**
   * The larger direction, from 0 to 1. It is high when one text has the words of the other text. It goes down with the length of the
   * longer text, because BM25 divides the count of a word by the length. Two texts with the same words give 1.
   */
  readonly either: number;
  /** The count of the different words of the shorter text. A high score of a short text tells little. */
  readonly words: number;
  /** `true` when the two texts have the same words with a digit. Two notes on different versions have different ones. */
  readonly sameNumbers: boolean;
}

/** The scores of the pairs of a set of texts. */
export interface WordPairs {
  /** This function gives the score of two texts. Two texts with no common word, or an id that is not in the set, give `NO_PAIR_SCORE`. */
  readonly score: (a: string, b: string) => PairScore;
  /** This function gives the ids of the texts with the most words of one text, best first. A tie keeps the order of the set. */
  readonly near: (id: string, count: number) => readonly string[];
  /** This function gives the words that two texts share, the rarest word of the set first. */
  readonly shared: (a: string, b: string, count: number) => readonly string[];
}

/** The score of two texts with no common word. */
export const NO_PAIR_SCORE: PairScore = Object.freeze({ both: 0, either: 0, words: 0, sameNumbers: false });

const HAS_DIGIT = /\p{Nd}/u;

/**
 * This function gives the scores of the pairs of a set of texts. It uses BM25, so a rare word of the set counts more than a
 * common word, and it needs no model.
 *
 * - A BM25 score has no fixed top. So the score of a pair is a part of the score of a text with itself.
 * - The order of the two ids does not change the score of the pair.
 * - The set keeps the scores of each text that you read, as one number for each text of the set. Thus a read of all the
 *   pairs of 10000 texts keeps 800 MB. For a large set, read `near` for the few texts that you need.
 *
 * @param texts - For each id, the words of its text, for example from `searchWords` of the entry `./search`. A word that
 *   comes two times is in the list two times.
 * @returns The functions of the set. They do not see a later change of `texts`.
 */
export function wordPairs(texts: ReadonlyMap<string, readonly string[]>): WordPairs {
  const ids = [...texts.keys()];
  const at = new Map(ids.map((id, position) => [id, position]));
  const index = bm25Index([...texts.values()]);
  const terms = [...texts.values()].map((words) => [...new Set(words)]);
  const numbers = terms.map((list) => list.filter((word) => HAS_DIGIT.test(word)).sort().join(" "));
  const counts = new Map<string, number>();
  for (const list of terms) for (const word of list) counts.set(word, (counts.get(word) ?? 0) + 1);
  const kept = new Map<number, Float64Array>();
  const scoresOf = (position: number): Float64Array => {
    let scores = kept.get(position);
    if (scores === undefined) {
      scores = new Float64Array(terms.length);
      for (const rank of bm25Rank(index, terms[position]!)) scores[rank.index] = rank.score;
      kept.set(position, scores);
    }
    return scores;
  };
  return {
    score(a, b) {
      const [i, j] = [at.get(a), at.get(b)];
      if (i === undefined || j === undefined) return NO_PAIR_SCORE;
      const [from, back] = [scoresOf(i), scoresOf(j)];
      // Two texts with no common word have the score 0. A text with no word also has the score 0 with itself.
      if (from[j]! <= 0 || back[i]! <= 0) return NO_PAIR_SCORE;
      const there = Math.min(1, from[j]! / from[i]!);
      const here = Math.min(1, back[i]! / back[j]!);
      return { both: Math.min(there, here), either: Math.max(there, here), words: Math.min(terms[i]!.length, terms[j]!.length), sameNumbers: numbers[i] === numbers[j] };
    },
    near(id, count) {
      const i = at.get(id);
      if (i === undefined) return [];
      const scores = scoresOf(i);
      const others = [...scores.keys()].filter((j) => j !== i && scores[j]! > 0);
      return others.sort((a, b) => scores[b]! - scores[a]! || a - b).slice(0, count).map((j) => ids[j]!);
    },
    shared(a, b, count) {
      const [i, j] = [at.get(a), at.get(b)];
      if (i === undefined || j === undefined) return [];
      const other = new Set(terms[j]);
      const both = terms[i]!.filter((word) => other.has(word));
      return both.sort((x, y) => counts.get(x)! - counts.get(y)! || (x < y ? -1 : 1)).slice(0, count);
    },
  };
}
