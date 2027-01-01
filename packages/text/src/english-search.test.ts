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

  it("cuts the end of a possessive, and keeps a short word", () => {
    for (const [word, stem] of [["cat's", "cat"], ["cat\u2019s", "cat"], ["boss's", "boss"], ["batteries's", "battery"], ["it's", "it"], ["s", "s"], ["is", "is"], ["as", "as"], ["'s", "'s"]] as const) expect(sStem(word), word).toBe(stem);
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
  it("holds each word of the three groups that its text names", () => {
    const groups = {
      articles: "a an the",
      // The word `mine` names a thing too, so it is not in the list
      pronouns:
        "i me my myself you your yours yourself yourselves he him his himself she her hers herself it its itself we us our ours ourselves " +
        "they them their theirs themselves this that these those",
      verbs: "be am is are was were been being do does did done doing have has had having",
    };
    for (const [name, words] of Object.entries(groups)) expect(words.split(" ").filter((word) => !ENGLISH_STOP_WORDS.has(word)), name).toEqual([]);
    expect(ENGLISH_STOP_WORDS.has("mine")).toBe(false);
  });

  it("holds search keys, and no word that names a thing", () => {
    for (const word of ENGLISH_STOP_WORDS) expect(searchKey(word)).toBe(word);
    expect(ENGLISH_STOP_WORDS.has("can")).toBe(false);
    expect(ENGLISH_STOP_WORDS.has("how")).toBe(true);
  });
});
