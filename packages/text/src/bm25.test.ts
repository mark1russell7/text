import { seedOf } from "@mark1russell7/rigor-generators";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BM25_B, BM25_FORMAT, BM25_K1, bm25Index, bm25Rank, bm25RankTerms, type Bm25Index, type Bm25Score, type Bm25Term } from "./bm25.ts";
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

/** The scores of a rank, in the order of the corpus. */
const byDocument = (ranks: readonly Bm25Score[]): number[] => [...ranks].sort((a, b) => a.index - b.index).map((rank) => rank.score);

describe("bm25RankTerms, a term with more than one form", () => {
  const tools = bm25Index([["delete", "file"], ["remove", "file"], ["read", "file"], ["delete", "remove"]]);

  it("finds a document by a synonym, at the weight of the synonym", () => {
    const exact = byDocument(bm25Rank(tools, ["delete"]));
    const half = byDocument(bm25RankTerms(tools, [[{ word: "erase" }, { word: "delete", weight: 0.5 }]]));
    expect(half).toEqual(exact.map((score) => score / 2));
  });

  it("gives a document the score of its best form, not the sum", () => {
    const both: Bm25Term = [{ word: "remove" }, { word: "delete", weight: 0.5 }];
    const remove = byDocument(bm25Rank(tools, ["remove"]));
    const scores = byDocument(bm25RankTerms(tools, [both]));
    expect(scores[3]).toBe(remove[3]);
    expect(scores[0]).toBeGreaterThan(0);
    expect(scores[1]).toBeGreaterThan(scores[0] ?? Number.NaN);
    expect(scores[2]).toBe(0);
  });

  it("gives each form its own df, so a common synonym does not lower the weight of a rare word", () => {
    const corpus = bm25Index([["rare"], ["common"], ["common"], ["common"]]);
    const alone = byDocument(bm25Rank(corpus, ["rare"]));
    expect(byDocument(bm25RankTerms(corpus, [[{ word: "rare" }, { word: "common", weight: 0.5 }]]))[0]).toBe(alone[0]);
  });

  it("gives the scores of bm25Rank for terms with one form of the weight 1", () => {
    expect(bm25RankTerms(tools, [[{ word: "delete" }]])).toEqual(bm25Rank(tools, ["delete"]));
  });

  it("adds 0 for a term with no forms or with the weight 0", () => {
    expect(byDocument(bm25RankTerms(tools, [[], [{ word: "file", weight: 0 }]]))).toEqual([0, 0, 0, 0]);
  });

  it("refuses a bad weight", () => {
    for (const weight of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => bm25RankTerms(tools, [[{ word: "file", weight }]])).toThrow(new RangeError(`bm25RankTerms: a weight is ${weight}. It must be a finite number of 0 or more.`));
    }
  });
});

describe("bm25RankTerms, the option prefix", () => {
  const tools = bm25Index([["bootstrap", "median"], ["boot", "median"], ["reboot", "median"], ["constructor", "median"]]);

  it("finds a longer word that starts with the word of the query, after the exact word", () => {
    expect(bm25Rank(tools, ["boot"]).filter((rank) => rank.score > 0).map((rank) => rank.index)).toEqual([1]);
    expect(bm25RankTerms(tools, [[{ word: "boot" }]], { prefix: {} }).filter((rank) => rank.score > 0).map((rank) => rank.index)).toEqual([1, 0]);
  });

  it("counts a longer word at its weight, and the df has each document with one of the words", () => {
    // 2 of 4 documents agree. Each document has the mean length, so the length has no effect.
    const weight = Math.log(1 + 2.5 / 2.5);
    const scores = byDocument(bm25RankTerms(tools, [[{ word: "boot" }]], { prefix: { weight: 0.25 } }));
    expect(scores[0]).toBeCloseTo((weight * 0.25 * 2.2) / (0.25 + 1.2), 12);
    expect(scores[1]).toBeCloseTo((weight * 2.2) / (1 + 1.2), 12);
  });

  it("needs 3 code units of a word by default, or the number of min", () => {
    const found = (word: string, min?: number): number => bm25RankTerms(tools, [[{ word }]], { prefix: min === undefined ? {} : { min } }).filter((rank) => rank.score > 0).length;
    expect(found("bo")).toBe(0);
    expect(found("boo")).toBe(2);
    expect(found("bo", 2)).toBe(2);
    expect(found("boo", 4)).toBe(0);
  });

  it("agrees with no longer word at the weight 0", () => {
    expect(bm25RankTerms(tools, [[{ word: "boot" }]], { prefix: { weight: 0 } })).toEqual(bm25Rank(tools, ["boot"]));
  });

  it("applies to each form of a term", () => {
    const scores = byDocument(bm25RankTerms(tools, [[{ word: "start" }, { word: "boot", weight: 0.5 }]], { prefix: {} }));
    expect(scores).toEqual(byDocument(bm25RankTerms(tools, [[{ word: "boot" }]], { prefix: {} })).map((score) => score / 2));
  });

  it("does not change the index", () => {
    const before = JSON.stringify(tools);
    bm25RankTerms(tools, [[{ word: "boot" }], [{ word: "med" }, { word: "con" }]], { prefix: {} });
    expect(JSON.stringify(tools)).toBe(before);
  });

  it("refuses a bad weight and a bad min", () => {
    expect(() => bm25RankTerms(tools, [[{ word: "boot" }]], { prefix: { weight: -0.5 } })).toThrow(new RangeError("bm25RankTerms: a weight is -0.5. It must be a finite number of 0 or more."));
    for (const min of [0, 1.5, Number.NaN]) expect(() => bm25RankTerms(tools, [[{ word: "boot" }]], { prefix: { min } })).toThrow(new RangeError(`bm25RankTerms: prefix.min is ${min}. It must be an integer of 1 or more.`));
  });
});

/**
 * The expansions of a catalog search that merged the postings itself before this module had them. Each form of a term is a
 * rank of an index with one term, and that term has the postings of the word and of the words that start with it.
 */
function mergedRank(index: Bm25Index, terms: readonly Bm25Term[], weight: number, min: number): number[] {
  const scores = new Array<number>(index.lengths.length).fill(0);
  for (const forms of terms) {
    const best = new Array<number>(scores.length).fill(0);
    for (const form of forms) {
      const counts = new Map<number, number>();
      for (const [word, postings] of Object.entries(index.postings)) {
        const part = word === form.word ? 1 : form.word.length >= min && word.startsWith(form.word) ? weight : 0;
        if (part === 0) continue;
        for (const [document, count] of postings) counts.set(document, (counts.get(document) ?? 0) + count * part);
      }
      for (const { index: at, score } of bm25Rank({ ...index, postings: { query: [...counts] } }, ["query"])) best[at] = Math.max(best[at] ?? 0, (form.weight ?? 1) * score);
    }
    best.forEach((score, at) => (scores[at] = (scores[at] ?? 0) + score));
  }
  return scores;
}

describe("bm25RankTerms, the forms and the prefix together", () => {
  // The words have common starts, so many words agree with a longer word.
  const word = fc.constantFrom("a", "ab", "abc", "abcd", "abd", "b", "ba", "bab", "babc", "c");
  const term = fc.array(fc.record({ word, weight: fc.constantFrom(0.25, 0.5, 1) }), { maxLength: 4 });

  it("gives the scores of a search that merges the postings itself", async () => {
    await fc.assert(
      fc.property(fc.array(fc.array(word, { maxLength: 8 }), { maxLength: 12 }), fc.array(term, { maxLength: 4 }), fc.constantFrom(0.5, 0.75), fc.integer({ min: 1, max: 4 }), (corpus, terms, weight, min) => {
        const index = bm25Index(corpus);
        const wanted = mergedRank(index, terms, weight, min);
        byDocument(bm25RankTerms(index, terms, { prefix: { weight, min } })).forEach((score, at) => expect(score).toBeCloseTo(wanted[at] ?? Number.NaN, 12));
      }),
      { seed: seedOf("text/bm25/forms-and-prefix"), numRuns: 500 },
    );
  });
});

describe("the order of the corpus", () => {
  it("does not change the score of a document, with synonyms, starts of words and each weight (property, seeded)", async () => {
    const word = fc.constantFrom("boot", "boots", "bootstrap", "booting", "bo", "median", "mean", "file");
    const weight = fc.constantFrom(0, 0.1, 0.3, 0.5, 0.7, 1);
    const form = fc.record({ word, weight });
    const corpusAndOrder = fc
      .array(fc.array(word, { maxLength: 12 }), { minLength: 1, maxLength: 10 })
      .chain((texts) => fc.tuple(fc.constant(texts), fc.shuffledSubarray([...texts.keys()], { minLength: texts.length })));
    await fc.assert(
      fc.property(corpusAndOrder, fc.array(fc.array(form, { maxLength: 3 }), { maxLength: 3 }), weight, ([texts, order], terms, share) => {
        const moved = order.map((at) => texts[at] ?? []);
        const query = terms.flat().map((one) => one.word);
        for (const rank of [
          (index: Bm25Index) => bm25Rank(index, query),
          (index: Bm25Index) => bm25RankTerms(index, terms, { prefix: { weight: share } }),
        ]) {
          const scores = byDocument(rank(bm25Index(texts)));
          expect(byDocument(rank(bm25Index(moved)))).toEqual(order.map((at) => scores[at]));
        }
      }),
      { seed: seedOf("text/bm25/order"), numRuns: 1000 },
    );
  });
});

describe("the options of a rank by words", () => {
  const index = bm25Index([["a", "b"], ["c"], ["a", "a"], ["d"], ["a", "c", "c"]]);
  it("gives only the hits, and at most the limit, in the order of the full rank", () => {
    const full = bm25Rank(index, ["a", "c"]);
    expect(full).toHaveLength(5);
    const hits = bm25Rank(index, ["a", "c"], { hits: true });
    expect(hits).toEqual(full.filter((one) => one.score > 0));
    expect(hits).toHaveLength(4);
    expect(bm25Rank(index, ["a", "c"], { hits: true, limit: 2 })).toEqual(full.slice(0, 2));
    expect(bm25Rank(index, ["a"], { limit: 0 })).toEqual([]);
    expect(bm25Rank(index, ["z"], { hits: true })).toEqual([]);
    const terms = [[{ word: "a" }]];
    expect(bm25RankTerms(index, terms, { hits: true, limit: 2 })).toEqual(bm25RankTerms(index, terms).slice(0, 2));
    expect(bm25RankTerms(index, terms, { hits: true })).toHaveLength(3);
  });

  it("refuses a wrong limit", () => {
    for (const limit of [-1, 1.5, Number.NaN]) {
      expect(() => bm25Rank(index, ["a"], { limit })).toThrow("bm25Rank: limit");
      expect(() => bm25RankTerms(index, [], { limit })).toThrow("bm25RankTerms: limit");
    }
  });

  it("refuses an index of a different format, and names the two formats", () => {
    const old = { ...index, format: "bm25/0" } as unknown as Bm25Index;
    expect(() => bm25Rank(old, ["a"])).toThrow(/bm25Rank: .*bm25\/0.*bm25\/1/);
    expect(() => bm25RankTerms(old, [])).toThrow(RangeError);
    expect(() => bm25Rank({} as Bm25Index, ["a"])).toThrow("undefined");
  });

  it("exports the defaults of the parameters", () => {
    expect([index.k1, index.b]).toEqual([BM25_K1, BM25_B]);
    expect([BM25_K1, BM25_B]).toEqual([1.2, 0.75]);
  });
});
