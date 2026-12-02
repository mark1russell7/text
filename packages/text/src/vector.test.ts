import { describe, expect, it } from "vitest";
import { bm25Index, bm25Rank } from "./bm25.ts";
import { VECTOR_FORMAT, fuseRanks, unitVector, vectorIndex, vectorIndexBytes, vectorIndexOf, vectorRank } from "./vector.ts";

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
const vectors = (count: number, dims: number, seed = 7) => {
  let state = seed;
  const next = () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648 - 0.5;
  };
  return Array.from({ length: count }, () => Array.from({ length: dims }, next));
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
    const [query] = vectors(1, 384, 99);
    const rank = vectorRank(vectorIndex(corpus), query as number[]);
    for (const score of rank) expect(Math.abs(score.score - cosine(corpus[score.index] as number[], query as number[]))).toBeLessThan(0.01);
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
    const bm25 = bm25Rank(bm25Index(words), ["boil"]).filter((score) => score.score > 0);
    const meaning = vectorRank(vectorIndex([[1, 0.2], [0, 1], [0.9, 0.1]]), [1, 0]);
    expect(fuseRanks([bm25, meaning], { depth: 2 }).map((score) => score.index)).toEqual([0, 2]);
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
