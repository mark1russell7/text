import { random, seedsFrom } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { searchKey } from "./search.ts";
import { strings } from "../test/strings.ts";
import { markRanges, searchTerms, SNIPPET_MAX, snippetOf, termsIn, textWords, wordAgrees, wordCounts, WordIndex, type WordHit } from "./word-index.ts";

const put = (index: WordIndex, id: string, text: string, group = "g"): void => index.set(id, group, wordCounts([{ text, weight: 1 }]));
/** The hits in a fixed order. The score has 9 digits, because the sum of the same parts in another order can differ in its last digits. */
const listed = (hits: readonly WordHit[]): string[] => hits.map((hit) => `${hit.id} ${hit.score.toFixed(9)}`).sort();
const marked = (text: string, terms: readonly string[]): string[] => markRanges(text, terms).map(([start, end]) => text.slice(start, end));

describe("the words of a text", () => {
  it("splits at each character that is not a letter or a digit, so each part of an address is a word", () => {
    expect(textWords("Call index.search (AB-315) now")).toEqual(["call", "index", "search", "ab", "315", "now"]);
  });

  it("gives the words of a text with no spaces", () => {
    expect(textWords("東京都に住む").length).toBeGreaterThan(1);
    expect(textWords("Acme\u2122Labs One\u2120Two 東京")).toEqual(["acme", "labs", "one", "two", "東京"]);
  });

  it("reads each word of a search one time, and no more characters than the limit", () => {
    expect(searchTerms("map Map MAP", 200)).toEqual(["map"]);
    expect(searchTerms("alpha beta", 5)).toEqual(["alpha"]);
  });

  it("lets a word of two or more characters agree with a longer word, and a word of one character only with itself", () => {
    expect(wordAgrees("deploy", "deplo")).toBe(true);
    expect(wordAgrees("deploy", "deploy")).toBe(true);
    expect(wordAgrees("redeploy", "deploy")).toBe(false);
    expect(wordAgrees("a", "a")).toBe(true);
    expect(wordAgrees("apple", "a")).toBe(false);
  });

  it("counts the words of the search that a text has", () => {
    expect(termsIn("The relay is slow", ["relay", "slo", "fast"])).toBe(2);
    expect(termsIn("", ["relay"])).toBe(0);
  });

  it("counts each word of a text with the weight of its text", () => {
    expect([...wordCounts([{ text: "relay relay", weight: 1 }, { text: "relay", weight: 4 }])]).toEqual([["relay", 6]]);
  });
});

describe("the marks and the snippet", () => {
  it("marks each agreeing word of a text, with no regard to the case", () => {
    expect(marked("Deploy the site, then DEPLOYS again.", ["deploy"])).toEqual(["Deploy", "DEPLOYS"]);
    expect(marked("Straße and STRASSE", ["strasse"])).toEqual(["Straße", "STRASSE"]);
    expect(markRanges("anything", [])).toEqual([]);
  });

  it("cuts a long field around its first mark, at a white space, and keeps the marks right", () => {
    const field = `${"word ".repeat(80)}the needle here\nand ${"more ".repeat(80)}`;
    const { text, marks } = snippetOf(field, ["needle"]);
    expect(text.length).toBeLessThanOrEqual(SNIPPET_MAX);
    expect(text.startsWith("…word")).toBe(true);
    expect(text.endsWith("…")).toBe(true);
    expect(text).not.toContain("\n");
    expect(marks.map(([start, end]) => text.slice(start, end))).toEqual(["needle"]);
  });

  it("takes the most characters and the lead from its options", () => {
    const field = `${"word ".repeat(40)}the needle here and ${"more ".repeat(40)}`;
    const { text } = snippetOf(field, ["needle"], { max: 40, lead: 6 });
    expect(text.length).toBeLessThanOrEqual(40);
    expect(text.startsWith("…the needle")).toBe(true);
    expect(snippetOf("short text", ["text"], { max: 3 }).text.length).toBeLessThanOrEqual(3);
  });

  it("refuses a bad number of characters or a bad lead", () => {
    expect(() => snippetOf("text", [], { max: 2 })).toThrow(RangeError);
    expect(() => snippetOf("text", [], { max: 10.5 })).toThrow(RangeError);
    expect(() => snippetOf("text", [], { lead: -1 })).toThrow(RangeError);
  });

  it("has the first mark in the snippet, also when the lead is more than the most characters", () => {
    const field = `${"word ".repeat(40)}needle ${"more ".repeat(40)}`;
    for (const max of [12, 20, 30, 50, 51, 180]) expect(snippetOf(field, ["needle"], { max }).marks, String(max)).toHaveLength(1);
    expect(snippetOf(`${"a".repeat(100)}\u2014needle`, ["needle"], { max: 30 }).marks).toHaveLength(1);
  });

  it("keeps each grapheme whole at its two ends", () => {
    const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
    const flag = "\u{1F1E8}\u{1F1ED}";
    for (const part of ["\u{1F600}", family, flag, "e\u0301"]) {
      const field = `${part.repeat(60)}needle${part.repeat(60)}`;
      for (let max = 40; max < 60; max += 1) {
        const text = snippetOf(field, ["needle"], { max, lead: 15 }).text.replaceAll("\u2026", "");
        expect(text.length).toBeGreaterThan(5);
        expect(text.replace("needle", "").replaceAll(part, ""), `${part} ${max}`).toBe("");
        expect(text.isWellFormed()).toBe(true);
      }
    }
  });

  it("marks and counts a word with a typo with the option near", () => {
    const field = `${"word ".repeat(60)}the scheduler here ${"more ".repeat(60)}`;
    expect(markRanges("the scheduler", ["shceduler"])).toEqual([]);
    expect(markRanges("the scheduler", ["shceduler"], { near: true })).toEqual([[4, 13]]);
    expect(termsIn("the scheduler", ["shceduler", "teh"])).toBe(0);
    expect(termsIn("the scheduler", ["shceduler", "teh"], { near: true })).toBe(1);
    const { text, marks } = snippetOf(field, ["shceduler"], { near: true });
    expect(marks.map(([start, end]) => text.slice(start, end))).toEqual(["scheduler"]);
  });

  it("gives a snippet that holds its limit and marks only agreeing words, for each seeded text", () => {
    const r = random("text/word-index-snippet");
    for (const text of strings("text/word-index-snippet-texts", 300)) {
      const field = `${text} ${"x ".repeat(r.int(0, 120))}${text}`;
      const terms = searchTerms(r.pick(["a", "é", "日本", "z9", "amp p"]), 200);
      const max = r.int(3, 200);
      const snippet = snippetOf(field, terms, { max, lead: r.int(0, 60) });
      expect(snippet.text.length).toBeLessThanOrEqual(max);
      expect(snippet.text).not.toMatch(/[\n\r\t]/u);
      for (const [start, end] of snippet.marks) {
        const word = searchKey(snippet.text.slice(start, end));
        expect(terms.some((term) => wordAgrees(word, term))).toBe(true);
      }
    }
  });
});

describe("the marks of a word with a character of no width", () => {
  it("are the marks of the full word", () => {
    const text = "The pro\u00ADcess\u200B time";
    expect(textWords(text)).toEqual(["the", "process", "time"]);
    expect(markRanges(text, ["process"])).toEqual([[4, 12]]);
    expect(markRanges(text, ["time"])).toEqual([[14, 18]]);
  });
});

describe("the word index", () => {
  it("puts the exact word before a longer word, and a title before a body", () => {
    const index = new WordIndex();
    put(index, "longer", "deployment");
    put(index, "exact", "deploy");
    expect(index.search(["deploy"]).hits.map((hit) => hit.id)).toEqual(["exact", "longer"]);
    index.set("title", "g", wordCounts([{ text: "relay", weight: 4 }, { text: "one two three", weight: 1 }]));
    index.set("body", "g", wordCounts([{ text: "one", weight: 4 }, { text: "relay two three", weight: 1 }]));
    expect(index.search(["relay"]).hits.map((hit) => hit.id)).toEqual(["title", "body"]);
  });

  it("finds a word with a typo only when the search asks for near words", () => {
    const index = new WordIndex();
    put(index, "a", "the scheduler");
    expect(index.search(["shceduler"]).hits).toEqual([]);
    expect(index.search(["shceduler"], { near: true }).hits.map((hit) => hit.id)).toEqual(["a"]);
  });

  it("counts the edits of a near word in code points", () => {
    const index = new WordIndex();
    // Each letter of this script has two code units.
    const word = "\u{10428}\u{10429}\u{1042A}\u{1042B}\u{1042C}\u{1042D}\u{1042E}\u{1042F}";
    put(index, "a", word);
    expect(index.search([word.slice(0, -4).slice(2) + word.slice(-4)], { near: true }).hits).toHaveLength(1);
    expect(index.search([word.slice(4)], { near: true }).hits).toHaveLength(0);
    expect(index.search([`${word}\u{10430}\u{10431}`], { near: true }).hits).toHaveLength(1);
    expect(index.search([`${word}\u{10430}\u{10431}\u{10432}`], { near: true }).hits).toHaveLength(0);
  });

  it("refuses a count that is not finite with no change, and leaves out a word with a count of 0 or less", () => {
    const index = new WordIndex();
    put(index, "a", "relay");
    for (const count of [Number.NaN, Infinity, -Infinity]) expect(() => index.set("a", "g", new Map([["relay", 1], ["x", count]]))).toThrow(RangeError);
    expect(index.search(["relay"]).hits).toHaveLength(1);
    index.set("a", "g", new Map([["relay", 0], ["slow", -2], ["site", 0.2]]));
    expect([index.search(["relay"]).hits.length, index.search(["slow"]).hits.length, index.search(["site"]).hits.length]).toEqual([0, 0, 1]);
  });

  it("gives no hit for a search with no words, and for an empty index", () => {
    expect(new WordIndex().search(["a"]).hits).toEqual([]);
    const index = new WordIndex();
    put(index, "a", "word");
    expect(index.search([]).hits).toEqual([]);
  });

  it("holds a word that is the name of a property of an object", () => {
    const index = new WordIndex();
    put(index, "a", "constructor __proto__ toString");
    for (const word of ["constructor", "proto", "tostring"]) expect(index.search([word]).hits.map((hit) => hit.id), word).toEqual(["a"]);
  });

  it("tells its size, its documents and its words", () => {
    const index = new WordIndex();
    put(index, "a", "one two");
    put(index, "b", "two");
    expect([index.size, index.words, index.has("a"), index.has("c")]).toEqual([2, 2, true, false]);
    expect([...index.ids()]).toEqual(["a", "b"]);
    expect(index.delete("a")).toBe(true);
    expect(index.delete("a")).toBe(false);
  });

  it("drops the words of the removed documents from its memory", () => {
    const index = new WordIndex();
    for (let i = 0; i < 1600; i++) put(index, `d${i}`, `common only${i}`);
    for (let i = 0; i < 1500; i++) index.delete(`d${i}`);
    expect(index.size).toBe(100);
    expect(index.words).toBeLessThan(1000);
    expect(index.search(["common"]).hits).toHaveLength(100);
  });
});

describe("the properties of the word index (seeded)", () => {
  const VOCABULARY = ["map", "maps", "mapping", "relay", "relays", "deploy", "deployed", "slow", "site", "search", "a", "ab"];
  for (const seed of seedsFrom(process.env["SEED"], [1, 2, 3, 4, 5])) {
    it(`gives the same answer as a new index after each change, and reads only the groups and the ids of the search (seed ${seed})`, () => {
      const r = random(seed);
      const live = new Map<string, { group: string; text: string }>();
      const index = new WordIndex();
      for (let step = 0; step < 200; step++) {
        const id = `d${r.int(0, 40)}`;
        if (r.int(0, 3) === 0) {
          expect(index.delete(id)).toBe(live.delete(id));
        } else {
          const doc = { group: `g${r.int(0, 3)}`, text: Array.from({ length: r.int(0, 12) }, () => r.pick(VOCABULARY)).join(" ") };
          live.set(id, doc);
          put(index, id, doc.text, doc.group);
        }
        if (step % 10 !== 0) continue;
        const terms = searchTerms(Array.from({ length: r.int(1, 2) }, () => r.pick(VOCABULARY)).join(" "), 200);
        const groups = new Set(["g0", "g1", "g2", "g3"].filter(() => r.int(0, 1) === 1));
        const ids = new Set([...live.keys()].filter(() => r.int(0, 3) > 0));
        const only = new WordIndex();
        // The documents that the search does not read are not in the new index. So the equal scores show that they change no rank.
        for (const [key, doc] of live) if (groups.has(doc.group) && ids.has(key)) put(only, key, doc.text, doc.group);
        const found = index.search(terms, { groups: (group) => groups.has(group), ids });
        expect(listed(found.hits)).toEqual(listed(only.search(terms).hits));
        expect(found.searched).toBe(only.size);
        const agrees = [...live].filter(([key, doc]) => groups.has(doc.group) && ids.has(key) && terms.every((term) => textWords(doc.text).some((word) => wordAgrees(word, term))));
        expect(found.hits.map((hit) => hit.id).sort()).toEqual(agrees.map(([key]) => key).sort());
      }
    });
  }
});
