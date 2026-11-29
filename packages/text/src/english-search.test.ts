import { describe, expect, it } from "vitest";
import { ENGLISH_STOP_WORDS, sStem } from "./english-search.ts";
import { searchKey, searchWords } from "./search.ts";

describe("sStem", () => {
  it("applies the first rule of the S stemmer that agrees", () => {
    expect(sStem("batteries")).toBe("battery");
    expect(sStem("candles")).toBe("candle");
    expect(sStem("masks")).toBe("mask");
    expect(sStem("gas")).toBe("ga");
  });

  it("keeps the ends that the rules exclude", () => {
    expect(sStem("aies")).toBe("aie");
    expect(sStem("trees")).toBe("tree");
    expect(sStem("toes")).toBe("toe");
    expect(sStem("virus")).toBe("virus");
    expect(sStem("glass")).toBe("glass");
    expect(sStem("water")).toBe("water");
  });

  it("gives the plural and the singular one search key", () => {
    const options = { stop: ENGLISH_STOP_WORDS, stem: sStem };
    expect(searchWords("What do I do with the batteries?", options)).toEqual(searchWords("a battery", options));
    expect(searchWords("How do I treat the water?", options)).toEqual(["treat", "water"]);
  });
});

describe("ENGLISH_STOP_WORDS", () => {
  it("holds search keys, and no word that names a thing", () => {
    for (const word of ENGLISH_STOP_WORDS) expect(searchKey(word)).toBe(word);
    expect(ENGLISH_STOP_WORDS.has("can")).toBe(false);
    expect(ENGLISH_STOP_WORDS.has("how")).toBe(true);
  });
});
