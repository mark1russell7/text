import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { bm25Index, bm25Rank } from "./bm25.ts";
import { VECTOR_FORMAT, fuseRanks, unitVector, vectorIndex, vectorIndexBytes, vectorIndexOf, vectorRank, type VectorIndex } from "./vector.ts";

const cosine = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += (a[i] as number) * (b[i] as number);
    aa += (a[i] as number) ** 2;
    bb += (b[i] as number) ** 2;
  }
  return dot / Math.sqrt(aa * bb);
};

/** A seeded set of vectors, so each run gets the same numbers. */
const vectors = (count: number, dims: number, name = "corpus") => {
  const r = random(`text/vector/${name}`);
  return Array.from({ length: count }, () => Array.from({ length: dims }, () => r.int(-500_000, 500_000) / 1_000_000));
};

describe("unitVector", () => {
  it("gives the vector with the length 1", () => {
    expect([...unitVector([3, 4])]).toEqual([expect.closeTo(0.6, 6), expect.closeTo(0.8, 6)]);
  });

  it("refuses an empty vector, a number that is not finite and the vector 0", () => {
    expect(() => unitVector([])).toThrow(RangeError);
    expect(() => unitVector([1, Number.NaN])).toThrow(RangeError);
    expect(() => unitVector([0, 0])).toThrow(RangeError);
  });

  it("keeps the direction of a very large and of a very small vector", () => {
    for (const size of [1e200, 1e-170, 1e-300, 5e-324 * 2 ** 40]) {
      const unit = unitVector([3 * size, 4 * size]);
      if (Number.isFinite(4 * size)) expect([...unit], String(size)).toEqual([expect.closeTo(0.6, 6), expect.closeTo(0.8, 6)]);
    }
    expect([...unitVector([1e308, -1e308])]).toEqual([expect.closeTo(Math.SQRT1_2, 6), expect.closeTo(-Math.SQRT1_2, 6)]);
  });
});

describe("vectorIndex", () => {
  it("keeps the largest number of each unit vector as the code 127", () => {
    const index = vectorIndex([[3, 4], [0, -2]]);
    expect(index.format).toBe(VECTOR_FORMAT);
    expect(index.dims).toBe(2);
    expect([...index.codes]).toEqual([95, 127, 0, -127]);
    expect(index.scales[0]).toBeCloseTo(0.8 / 127, 6);
  });

  it("refuses vectors of different lengths", () => {
    expect(() => vectorIndex([[1, 2], [1, 2, 3]])).toThrow(RangeError);
  });

  it("gives an empty index for an empty corpus", () => {
    expect(vectorIndex([])).toEqual({ format: VECTOR_FORMAT, dims: 0, scales: new Float32Array(0), codes: new Int8Array(0) });
  });
});

describe("vectorRank", () => {
  it("gives the cosine of each document, best first, and a tie keeps the order of the corpus", () => {
    const index = vectorIndex([[1, 0], [0, 1], [1, 1], [0, 1]]);
    const rank = vectorRank(index, [0, 2]);
    expect(rank.map((score) => score.index)).toEqual([1, 3, 2, 0]);
    expect(rank[0]?.score).toBeCloseTo(1, 6);
    expect(rank[2]?.score).toBeCloseTo(Math.SQRT1_2, 2);
    expect(rank[3]?.score).toBeCloseTo(0, 6);
  });

  it("keeps the cosine of 384 numbers within 0.01 of the exact cosine", () => {
    const corpus = vectors(50, 384);
    const [query] = vectors(1, 384, "query");
    const rank = vectorRank(vectorIndex(corpus), query as number[]);
    for (const score of rank) expect(Math.abs(score.score - cosine(corpus[score.index] as number[], query as number[]))).toBeLessThan(0.01);
  });

  it("gives a score from -1 to 1, with an error under the bound of its text", () => {
    for (const dims of [1, 2, 3, 16, 100]) {
      const corpus = vectors(30, dims, `bound-${dims}`);
      // A vector with one large number has the largest error.
      corpus.push(Array.from({ length: dims }, (_, at) => (at === 0 ? 1 : 0.0039)));
      const index = vectorIndex(corpus);
      for (const query of [...corpus, ...corpus.map((vector) => vector.map((value) => -value))]) {
        for (const { index: at, score } of vectorRank(index, query)) {
          expect(Math.abs(score)).toBeLessThanOrEqual(1);
          const largest = Math.max(...unitVector(corpus[at]!).map(Math.abs));
          expect(Math.abs(score - cosine(corpus[at]!, query))).toBeLessThanOrEqual((Math.sqrt(dims) * largest) / 254 + 1e-5);
        }
      }
    }
  });

  it("gives no document for an empty index, as bm25Rank does", () => {
    expect(vectorRank(vectorIndex([]), [1, 2, 3])).toEqual([]);
    expect(bm25Rank(bm25Index([]), ["a"])).toEqual([]);
  });

  it("refuses an index of a different format", () => {
    const old = { ...vectorIndex([[1, 0]]), format: "vectors/0" } as unknown as VectorIndex;
    expect(() => vectorRank(old, [1, 0])).toThrow(/vectors\/0.*vectors\/1/);
    expect(() => vectorIndexBytes(old)).toThrow(RangeError);
  });

  it("refuses a query of the wrong length", () => {
    expect(() => vectorRank(vectorIndex([[1, 0]]), [1, 0, 0])).toThrow(RangeError);
  });
});

describe("fuseRanks", () => {
  it("adds 1 / (k + place) over the ranks", () => {
    const fused = fuseRanks([[{ index: 2 }, { index: 0 }], [{ index: 0 }, { index: 1 }]], { k: 1 });
    expect(fused).toEqual([
      { index: 0, score: 1 / 3 + 1 / 2 },
      { index: 2, score: 1 / 2 },
      { index: 1, score: 1 / 3 },
    ]);
  });

  it("reads only the first places of each rank with a depth, and a tie keeps the order of the first rank", () => {
    const fused = fuseRanks([[{ index: 5 }, { index: 6 }], [{ index: 7 }, { index: 5 }]], { depth: 1 });
    expect(fused.map((score) => score.index)).toEqual([5, 7]);
  });

  it("joins a BM25 rank and a vector rank", () => {
    const words = [["boil", "water"], ["store", "fuel"], ["purify", "drink"]];
    const bm25 = bm25Rank(bm25Index(words), ["boil"], { hits: true });
    const meaning = vectorRank(vectorIndex([[1, 0.2], [0, 1], [0.9, 0.1]]), [1, 0]);
    expect(fuseRanks([bm25, meaning], { depth: 2 }).map((score) => score.index)).toEqual([0, 2]);
  });

  it("has the constant 60 as the default", () => {
    expect(fuseRanks([[{ index: 4 }]])).toEqual([{ index: 4, score: 1 / 61 }]);
  });

  it("gives the same score for the same places, in each order of the ranks", () => {
    const r = random("text/vector/fuse-order");
    for (let run = 0; run < 200; run += 1) {
      const places = Array.from({ length: 4 }, () => r.int(0, 50));
      const shuffled = r.shuffle(places);
      const ranks = places.map((place, at) => {
        const rank = Array.from({ length: 60 }, (_, index) => ({ index: 100 + index + at * 100 }));
        rank[place] = { index: 1 };
        // A rank can have the two documents at one place only when it has one of them, so document 2 has ranks of its own.
        return rank;
      });
      const others = shuffled.map((place, at) => {
        const rank = Array.from({ length: 60 }, (_, index) => ({ index: 1000 + index + at * 100 }));
        rank[place] = { index: 2 };
        return rank;
      });
      const fused = fuseRanks([...others, ...ranks]);
      const scoreOf = (index: number): number | undefined => fused.find((one) => one.index === index)?.score;
      expect(scoreOf(1)).toBe(scoreOf(2));
    }
  });

  it("counts a document one time in each rank, at its first place", () => {
    expect(fuseRanks([[{ index: 3 }, { index: 8 }, { index: 3 }]], { k: 1 })).toEqual([
      { index: 3, score: 1 / 2 },
      { index: 8, score: 1 / 3 },
    ]);
  });

  it("refuses a bad k or depth", () => {
    expect(() => fuseRanks([], { k: 0 })).toThrow(RangeError);
    expect(() => fuseRanks([], { depth: 1.5 })).toThrow(RangeError);
  });
});

describe("vectorIndexBytes and vectorIndexOf", () => {
  it("give the same index after a round trip", () => {
    const index = vectorIndex(vectors(3, 8));
    const bytes = vectorIndexBytes(index);
    expect(bytes.length).toBe(12 + 3 * 4 + 3 * 8);
    expect(vectorIndexOf(bytes)).toEqual(index);
  });

  it("read bytes at an offset of a larger buffer", () => {
    const bytes = vectorIndexBytes(vectorIndex([[1, 2]]));
    const larger = new Uint8Array(bytes.length + 5);
    larger.set(bytes, 5);
    expect(vectorIndexOf(larger.subarray(5)).dims).toBe(2);
  });

  it("refuse bytes with no magic number or with a wrong length", () => {
    const bytes = vectorIndexBytes(vectorIndex([[1, 2]]));
    expect(() => vectorIndexOf(bytes.subarray(0, 8))).toThrow(RangeError);
    expect(() => vectorIndexOf(bytes.subarray(0, bytes.length - 1))).toThrow(RangeError);
    const wrong = bytes.slice();
    wrong[0] = 0;
    expect(() => vectorIndexOf(wrong)).toThrow(RangeError);
  });
});
