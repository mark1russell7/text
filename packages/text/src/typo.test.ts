import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { strings } from "../test/strings.ts";
import { wordSearch } from "./search.ts";
import { editDistance, typoEdits, typoSearch } from "./typo.ts";

/** The edit distance of the definition: the whole table of the optimal string alignment, with no limit and no cut of the same ends. */
function referenceDistance(a: string, b: string): number {
  const x = Array.from(a);
  const y = Array.from(b);
  const d = Array.from({ length: x.length + 1 }, (_, i) => Array.from({ length: y.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= x.length; i++) {
    for (let j = 1; j <= y.length; j++) {
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (x[i - 1] === y[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  }
  return d[x.length]![y.length]!;
}

describe("editDistance", () => {
  it("counts the insertions, the removals, the changes and the swaps", () => {
    expect(editDistance("", "")).toBe(0);
    expect(editDistance("abc", "")).toBe(3);
    expect(editDistance("", "abc")).toBe(3);
    expect(editDistance("kitten", "sitting")).toBe(3);
    expect(editDistance("sketchbok", "sketchbook")).toBe(1);
    expect(editDistance("ab", "ba")).toBe(1);
    expect(editDistance("form", "from")).toBe(1);
  });

  it("does not edit a swapped part again: the optimal string alignment of ca and abc is 3", () => {
    expect(editDistance("ca", "abc")).toBe(3);
  });

  it("counts code points: an emoji is one character", () => {
    expect(editDistance("😀a", "a😀")).toBe(1);
    expect(editDistance("😀", "😁")).toBe(1);
    expect(editDistance("a😀", "a")).toBe(1);
  });

  it("gives limit + 1 above the limit, and the distance at or below it", () => {
    expect(editDistance("kitten", "sitting", 2)).toBe(3);
    expect(editDistance("kitten", "sitting", 3)).toBe(3);
    expect(editDistance("abc", "abc", 0)).toBe(0);
    expect(editDistance("abc", "abd", 0)).toBe(1);
    expect(editDistance("a", "abcdef", 1)).toBe(2);
  });

  it("refuses a limit that is not an integer of 0 or more", () => {
    for (const limit of [-1, 1.5, Number.NaN, Number.NEGATIVE_INFINITY]) expect(() => editDistance("a", "b", limit)).toThrow(RangeError);
  });

  it("agrees with the whole table and is symmetric, for seeded strings, with each limit", () => {
    const r = random("text/edit-distance");
    const parts = ["a", "b", "c", "ab", "😀", "é"];
    for (let n = 0; n < 1500; n++) {
      const a = Array.from({ length: r.int(0, 7) }, () => r.pick(parts)).join("");
      const b = Array.from({ length: r.int(0, 7) }, () => r.pick(parts)).join("");
      const exact = referenceDistance(a, b);
      expect(editDistance(a, b)).toBe(exact);
      expect(editDistance(b, a)).toBe(exact);
      const limit = r.int(0, 4);
      expect(editDistance(a, b, limit)).toBe(Math.min(exact, limit + 1));
    }
  });
});

describe("typoEdits", () => {
  it("gives 0 edits to a short word, 1 from 4 code points and 2 from 8", () => {
    expect(typoEdits("zoo")).toBe(0);
    expect(typoEdits("zoom")).toBe(1);
    expect(typoEdits("groceri")).toBe(1);
    expect(typoEdits("sketchbo")).toBe(2);
    expect(typoEdits("😀😀😀😀")).toBe(1);
  });

  it("takes other lengths, and refuses a length that is not an integer of 1 or more", () => {
    expect(typoEdits("abc", { one: 3, two: 5 })).toBe(1);
    expect(typoEdits("abcde", { one: 3, two: 5 })).toBe(2);
    for (const bad of [0, -1, 2.5, Number.NaN]) {
      expect(() => typoEdits("abc", { one: bad })).toThrow(RangeError);
      expect(() => typoEdits("abc", { two: bad })).toThrow(RangeError);
    }
  });
});

describe("typoSearch", () => {
  it("finds a word with a typo of one edit, and a long word with two edits", () => {
    expect(typoSearch("sketchbok")("The Sketchbook page")).toBe(true);
    expect(typoSearch("grocries")("A list of groceries")).toBe(true);
    expect(typoSearch("upolad")("The upload of a file")).toBe(true);
    expect(typoSearch("skecthbok")("The Sketchbook page")).toBe(true);
  });

  it("gives no typo to a short word, and refuses a word that is too far", () => {
    expect(typoSearch("bik")("A bike ride")).toBe(true);
    expect(typoSearch("bke")("A bike ride")).toBe(false);
    expect(typoSearch("bkie")("A bike ride")).toBe(true);
    expect(typoSearch("zoon")("Zoom in on the map")).toBe(true);
    expect(typoSearch("zxxm")("Zoom in on the map")).toBe(false);
  });

  it("needs each word of the search, in any order", () => {
    const test = typoSearch("map zoon");
    expect(test("Zoom in on the map")).toBe(true);
    expect(test("Zoom in on the page")).toBe(false);
    expect(typoSearch("")("anything")).toBe(true);
    expect(typoSearch("  ")("")).toBe(true);
  });

  it("agrees with wordSearch on each text that wordSearch finds", () => {
    const r = random("text/typo-search");
    for (const text of strings("text/typo-search", 1500)) {
      const query = text.slice(0, r.int(0, text.length));
      if (wordSearch(query)(text)) expect(typoSearch(query)(text)).toBe(true);
    }
  });

  it("uses the words that the caller gives in place of the words of the text", () => {
    const test = typoSearch("sketchbok");
    expect(test("no match here", ["sketchbook"])).toBe(true);
    expect(test("The Sketchbook page", [])).toBe(false);
  });
});
