import { seedOf } from "@mark1russell7/rigor-generators";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bm25Index, bm25Rank } from "./bm25.ts";
import { searchWords } from "./search.ts";
import { NO_PAIR_SCORE, wordPairs } from "./word-pairs.ts";

/** This helper gives the pairs of texts, with the words of the search. */
const pairsOf = (texts: Readonly<Record<string, string>>) => wordPairs(new Map(Object.entries(texts).map(([id, text]) => [id, searchWords(text)])));

const notes = pairsOf({
  pump: "the pump of the well is broken",
  again: "broken pump at the well",
  long: "the pump of the well is broken and the roof of the barn has a leak near the door",
  roof: "the roof has a leak",
  v1: "raise the parser to version 1",
  v2: "raise the parser to version 2",
  empty: "",
  other: "ship cargo",
});

describe("wordPairs: score", () => {
  it("gives a text with the same words the score 1, in any order", () => {
    const { both, either } = pairsOf({ a: "red fox", b: "fox red", c: "blue sea" }).score("a", "b");
    expect([both, either]).toEqual([1, 1]);
  });

  it("gives a text inside a longer text a high larger direction and a smaller other direction", () => {
    const inside = notes.score("pump", "long");
    expect(inside.either).toBeGreaterThan(0.6);
    expect(inside.both).toBeLessThan(inside.either);
    expect(notes.score("pump", "again").both).toBeGreaterThan(notes.score("pump", "roof").both);
  });

  it("tells that two texts have different numbers", () => {
    expect(notes.score("v1", "v2")).toMatchObject({ sameNumbers: false, words: 6 });
    expect(notes.score("pump", "again")).toMatchObject({ sameNumbers: true, words: 5 });
  });

  it("gives no score with no common word, with an empty text and with an id that is not in the set", () => {
    for (const [a, b] of [["pump", "other"], ["empty", "pump"], ["empty", "empty"], ["pump", "gone"], ["gone", "pump"]] as const) {
      expect(notes.score(a, b)).toBe(NO_PAIR_SCORE);
    }
  });

  it("stays from 0 to 1, is the same in the two orders, and is 1 for a text with itself (property, seeded)", async () => {
    const words = fc.array(fc.constantFrom("a", "b", "c", "d", "e1", "f2"), { maxLength: 8 });
    await fc.assert(
      fc.property(fc.array(words, { minLength: 1, maxLength: 6 }), (lists) => {
        const pairs = wordPairs(new Map(lists.map((list, i) => [String(i), list])));
        for (let i = 0; i < lists.length; i += 1) {
          for (let j = 0; j < lists.length; j += 1) {
            const score = pairs.score(String(i), String(j));
            expect(pairs.score(String(j), String(i))).toEqual(score);
            expect(score.both).toBeGreaterThanOrEqual(0);
            expect(score.either).toBeGreaterThanOrEqual(score.both);
            expect(score.either).toBeLessThanOrEqual(1);
            const common = lists[i]!.some((word) => lists[j]!.includes(word));
            expect(score === NO_PAIR_SCORE).toBe(!common);
            if (i === j && common) expect(score).toMatchObject({ both: 1, either: 1, sameNumbers: true });
          }
        }
      }),
      { seed: seedOf("text/word-pairs"), numRuns: 500 },
    );
  });

  it("gives a direction as the BM25 score of the pair divided by the score of the text with itself, with the same words (property, seeded)", async () => {
    // The pairs get the words of the search, so a second split of the words in `wordPairs` gives another score and a red test.
    const word = fc.constantFrom("Pump", "pump", "café", "well-known", "v2", "２", "the");
    const texts = fc.array(fc.array(word, { minLength: 1, maxLength: 8 }).map((words) => words.join(" ")), { minLength: 2, maxLength: 6 });
    await fc.assert(
      fc.property(texts, (list) => {
        const words = list.map((text) => searchWords(text));
        const index = bm25Index(words);
        const scoreOf = (query: number, text: number): number => bm25Rank(index, [...new Set(words[query])]).find((rank) => rank.index === text)?.score ?? 0;
        const pairs = wordPairs(new Map(words.map((one, id) => [String(id), one])));
        const there = Math.min(1, scoreOf(0, 1) / scoreOf(0, 0));
        const back = Math.min(1, scoreOf(1, 0) / scoreOf(1, 1));
        const { both, either } = pairs.score("0", "1");
        expect([both, either]).toEqual([Math.min(there, back), Math.max(there, back)]);
      }),
      { seed: seedOf("text/word-pairs/bm25"), numRuns: 500 },
    );
  });
});

describe("wordPairs: near and shared", () => {
  it("gives the nearest texts first, with no text that has no common word and not the text itself", () => {
    expect(notes.near("roof", 1)).toEqual(["long"]);
    const near = notes.near("pump", 10);
    expect(new Set(near.slice(0, 2))).toEqual(new Set(["again", "long"]));
    expect(near).not.toContain("pump");
    expect(near).not.toContain("other");
    expect(notes.near("gone", 3)).toEqual([]);
    expect(notes.near("empty", 3)).toEqual([]);
  });

  it("keeps the order of the set for a tie", () => {
    expect(pairsOf({ a: "red", b: "red", c: "red", d: "blue" }).near("b", 5)).toEqual(["a", "c"]);
  });

  it("gives the shared words, the rarest first, then in the order of the code units", () => {
    const pairs = pairsOf({ a: "zinc the apple", b: "the apple zinc zinc", c: "the" });
    expect(pairs.shared("a", "b", 5)).toEqual(["apple", "zinc", "the"]);
    expect(pairs.shared("a", "b", 1)).toEqual(["apple"]);
    expect(pairs.shared("a", "gone", 5)).toEqual([]);
    expect(pairs.shared("gone", "a", 5)).toEqual([]);
  });

  it("does not see a later change of the texts", () => {
    const words = ["red", "fox"];
    const texts = new Map([["a", words], ["b", ["red"]]]);
    const pairs = wordPairs(texts);
    words.push("sea");
    texts.set("c", ["red"]);
    expect(pairs.near("a", 5)).toEqual(["b"]);
    expect(pairs.shared("a", "a", 5)).toEqual(["fox", "red"]);
  });
});
