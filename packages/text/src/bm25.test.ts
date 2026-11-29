import { describe, expect, it } from "vitest";
import { BM25_FORMAT, bm25Index, bm25Rank } from "./bm25.ts";
import { searchWords } from "./search.ts";

const corpus = [["water", "boil", "water"], ["water", "store"], ["fire"]];
const index = bm25Index(corpus);

describe("bm25Index", () => {
  it("gives the lengths, the mean length and the postings as plain data", () => {
    expect(index).toEqual({
      format: BM25_FORMAT,
      k1: 1.2,
      b: 0.75,
      lengths: [3, 2, 1],
      average: 2,
      postings: { water: [[0, 2], [1, 1]], boil: [[0, 1]], store: [[1, 1]], fire: [[2, 1]] },
    });
  });

  it("refuses a bad k1 or b", () => {
    expect(() => bm25Index(corpus, { k1: -1 })).toThrow(RangeError);
    expect(() => bm25Index(corpus, { k1: Number.POSITIVE_INFINITY })).toThrow(RangeError);
    expect(() => bm25Index(corpus, { b: 1.5 })).toThrow(RangeError);
    expect(() => bm25Index(corpus, { b: Number.NaN })).toThrow(RangeError);
  });
});

describe("bm25Rank", () => {
  it("gives the score of the formula, best first", () => {
    // "water" is in 2 of 3 documents: the weight is ln(1 + 1.5 / 2.5). Document 0 has it 2 times in 3 words.
    const weight = Math.log(1.6);
    const ranks = bm25Rank(index, ["water"]);
    expect(ranks.map((rank) => rank.index)).toEqual([0, 1, 2]);
    expect(ranks[0]?.score).toBeCloseTo((weight * 2 * 2.2) / (2 + 1.2 * 1.375), 12);
    expect(ranks[1]?.score).toBeCloseTo((weight * 2.2) / (1 + 1.2), 12);
    expect(ranks[2]?.score).toBe(0);
  });

  it("gives a rare term more weight than a common term", () => {
    const [best] = bm25Rank(index, ["water", "store"]);
    expect(best?.index).toBe(1);
  });

  it("counts a term of the query one time, and adds 0 for a term not in the index", () => {
    expect(bm25Rank(index, ["boil", "boil", "smoke"])).toEqual(bm25Rank(index, ["boil"]));
  });

  it("keeps the order of the corpus for a tie", () => {
    expect(bm25Rank(index, ["smoke"]).map((rank) => rank.index)).toEqual([0, 1, 2]);
  });

  it("gives the same ranks from a JSON copy of the index", () => {
    const copy = JSON.parse(JSON.stringify(index)) as typeof index;
    expect(bm25Rank(copy, ["water", "fire"])).toEqual(bm25Rank(index, ["water", "fire"]));
  });

  it("finds a term with the name of a property of an object", () => {
    const odd = bm25Index([["__proto__"], ["constructor", "x"]]);
    expect(bm25Rank(odd, ["__proto__"])[0]?.index).toBe(0);
    expect(bm25Rank(odd, ["toString"]).every((rank) => rank.score === 0)).toBe(true);
  });

  it("gives no effect to the length with b of 0", () => {
    const flat = bm25Index([["a", "b", "c", "d"], ["a"]], { b: 0 });
    const [first, second] = bm25Rank(flat, ["a"]);
    expect(first?.score).toBeCloseTo(second?.score ?? Number.NaN, 12);
  });

  it("ranks the words of plain texts from searchWords", () => {
    const texts = ["Boil the water for one minute.", "Store the water in a cool place.", "Keep a fire extinguisher."];
    const words = bm25Index(texts.map((text) => searchWords(text)));
    expect(bm25Rank(words, searchWords("How long do I boil water?"))[0]?.index).toBe(0);
  });

  it("gives an empty list for an empty corpus", () => {
    expect(bm25Rank(bm25Index([]), ["water"])).toEqual([]);
  });
});
