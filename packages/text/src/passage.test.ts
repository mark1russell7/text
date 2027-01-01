import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { findPassage, passageFinder, passageKey, splitPassages } from "./passage.ts";
import { searchKey } from "./search.ts";

describe("passageKey", () => {
  it("folds the case, the quote marks, the dashes and the white space", () => {
    expect(passageKey("  \u201CBoil\u201D the\u00A0water \u2014 it\u2019s\n\tsafe.  ")).toBe('"boil" the water - it\'s safe.');
    expect(passageKey("\u00ABOui\u00BB \u201Elow\u201C \u2018a\u2019 6\u20327\u2033 \u22122 1\u20132")).toBe('"oui" "low" \'a\' 6\'7\'\' -2 1-2');
  });

  it("removes the characters with no width and keeps the accents", () => {
    expect(passageKey("pro\u00ADcess\u200B and\uFEFF caf\u00E9")).toBe("process and caf\u00E9");
    expect(passageKey("caf\u00E9")).not.toBe(passageKey("cafe"));
  });

  it("gives the same key for the key of a key", () => {
    const r = random("text/passage-key");
    const parts = ["A", "b", " ", "\n", "\u2019", "\u201C", "\u2014", "\u00AD", "\u200D", "\u00DF", "\uFB01", "e\u0301", "\u00A0", "-", "."];
    for (let run = 0; run < 500; run++) {
      const text = Array.from({ length: r.int(0, 20) }, () => r.pick(parts)).join("");
      expect(passageKey(passageKey(text)), JSON.stringify(text)).toBe(passageKey(text));
    }
  });
});

describe("findPassage", () => {
  const source = "Page 1-10\n\nUsing the process time for canning food at sea level may result in spoilage if you live at altitudes of 1,000 feet or more.\nWater boils at lower\ntemperatures as altitude increases.";

  it("finds a quote across a line break, in another case, and gives its span in the text", () => {
    const quote = "water boils at lower temperatures as altitude increases";
    const span = findPassage(source, quote);
    expect(span).toBeDefined();
    expect(source.slice(span!.start, span!.end)).toBe("Water boils at lower\ntemperatures as altitude increases");
  });

  it("finds a quote with curly quotes and dashes in a text with straight ones", () => {
    const text = 'He said "boil it - then cool it" and left.';
    const span = findPassage(text, "\u201Cboil it \u2013 then cool it\u201D");
    expect(text.slice(span!.start, span!.end)).toBe('"boil it - then cool it"');
  });

  it("gives the span of the whole grapheme for a key that expands", () => {
    const text = "Die Stra\u00DFe ist nass.";
    const span = findPassage(text, "STRASSE");
    expect(text.slice(span!.start, span!.end)).toBe("Stra\u00DFe");
  });

  it("gives undefined for a passage that the text does not hold, and for an empty passage", () => {
    expect(findPassage(source, "water boils at higher temperatures")).toBeUndefined();
    expect(findPassage(source, " \n ")).toBeUndefined();
    expect(findPassage("", "water")).toBeUndefined();
  });

  it("finds each passage that is a part of the text, on 500 seeded texts", () => {
    const r = random("text/find-passage");
    const parts = ["Boil ", "water", " \n", "\u2019s", "\u201Cit\u201D", " \u2014 ", "caf\u00E9", "\u00DF", ".", ","];
    for (let run = 0; run < 500; run++) {
      const text = Array.from({ length: r.int(1, 20) }, () => r.pick(parts)).join("");
      const from = r.int(0, text.length - 1);
      const to = r.int(from + 1, text.length);
      const passage = text.slice(from, to);
      const span = findPassage(text, passage);
      if (passageKey(passage) === "") {
        expect(span).toBeUndefined();
        continue;
      }
      expect(span, JSON.stringify([text, passage])).toBeDefined();
      // The span holds the passage again, so the span is a real place of the key in the text.
      expect(passageKey(text.slice(span!.start, span!.end)).includes(passageKey(passage)), JSON.stringify([text, passage])).toBe(true);
    }
  });
});

describe("the short way of the plain code units", () => {
  // The model reads each grapheme of the full text with the segmenter, and it keeps the place of each unit of the key.
  const model = (text: string): { key: string; starts: number[]; ends: number[] } => {
    const out = { key: "", starts: [] as number[], ends: [] as number[] };
    for (const { segment, index } of new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)) {
      const clean = segment.replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/gu, "");
      const key = /^\s*$/u.test(clean)
        ? clean.slice(0, 1).replace(/\s/u, " ")
        : searchKey(clean)
            .replace(/[\u2018-\u201B\u2032\u02BC]/gu, "'")
            .replace(/[\u201C-\u201F\u00AB\u00BB]/gu, '"')
            .replace(/[\u2010-\u2015\u2212]/gu, "-");
      if (key === " " && (out.key === "" || out.key.endsWith(" "))) continue;
      out.key += key;
      for (let unit = 0; unit < key.length; unit++) {
        out.starts.push(index);
        out.ends.push(index + segment.length);
      }
    }
    out.key = out.key.replace(/ $/u, "");
    return out;
  };
  const PARTS = ["a", "B", " ", "\r", "\n", "\r\n", "\u2019", "\u201C", "\u2014", "\u00AD", "\u200D", "\u0301", "\u00E9", "\u00DF", "\u00A9", "\u00A8", "\u{1F469}", "\u4E2D", "\u2028", "\uD800", "\uFEFF", "\u0600", "\uFDFA", "-"];

  it("gives the key and the span of the segmenter, on 2000 seeded texts", () => {
    const r = random("text/plain-units");
    for (let run = 0; run < 2000; run++) {
      const text = Array.from({ length: r.int(1, 16) }, () => r.pick(PARTS)).join("");
      const { key, starts, ends } = model(text);
      expect(passageKey(text), JSON.stringify(text)).toBe(key);
      const from = r.int(0, text.length - 1);
      const passage = text.slice(from, r.int(from + 1, text.length));
      const needle = model(passage).key;
      const at = needle === "" ? -1 : key.indexOf(needle);
      expect(findPassage(text, passage), JSON.stringify([text, passage])).toEqual(at < 0 ? undefined : { start: starts[at], end: ends[at + needle.length - 1] });
    }
  });

  it("gives the key and the span of the segmenter in long runs of common characters", () => {
    const r = random("text/common-runs");
    const words = ["Boil", " ", " ", "\r\n", "\n", "\t", "water", "\u2019s", "\u201C", "\u2026", "Stra\u00DFe", "\u00E9", "\u00A0", "\u2014"];
    for (const odd of ["e\u0301", "\u4E2D", "\u00AD", "\u00A8", "\u2017", "\u200D", "\u0600", "\r"]) {
      const text = Array.from({ length: 6000 }, (_, at) => (at % 1500 === 1499 ? odd : r.pick(words))).join("");
      const { key, starts, ends } = model(text);
      expect(passageKey(text)).toBe(key);
      const find = passageFinder(text);
      for (let run = 0; run < 100; run++) {
        const place = r.int(0, key.length - 40);
        const passage = text.slice(starts[place], ends[place + 39]);
        const needle = model(passage).key;
        const at = key.indexOf(needle);
        expect(find(passage), JSON.stringify([odd, passage])).toEqual({ start: starts[at], end: ends[at + needle.length - 1] });
      }
    }
  });

  it("finds many passages at each place of a long text with one finder", () => {
    const r = random("text/passage-finder");
    const text = Array.from({ length: 30_000 }, () => r.pick(PARTS)).join("");
    const { key, starts, ends } = model(text);
    const find = passageFinder(text);
    // The places around each step of 4096 units, and seeded places.
    const places = [0, 1, 4095, 4096, 4097, 8191, 8192, 8193, key.length - 30, ...Array.from({ length: 200 }, () => r.int(0, key.length - 30))];
    for (const place of places) {
      const passage = text.slice(starts[place], ends[place + 29]);
      const needle = passageKey(passage);
      const at = key.indexOf(needle);
      expect(at, String(place)).toBeGreaterThanOrEqual(0);
      expect(find(passage), String(place)).toEqual({ start: starts[at], end: ends[at + needle.length - 1] });
    }
    // A passage that goes across some steps.
    expect(find(text)).toEqual({ start: starts[0], end: ends[key.length - 1] });
    expect(find("not in the text")).toBeUndefined();
    expect(find(" ")).toBeUndefined();
  });
});

describe("splitPassages", () => {
  const words = (count: number, from = 1): string => Array.from({ length: count }, (_, i) => `w${String(from + i)}`).join(" ");

  it("gives no passage for a text with no word", () => {
    expect(splitPassages("")).toEqual([]);
    expect(splitPassages(" \n\n\t ")).toEqual([]);
  });

  it("puts whole paragraphs together up to the limit, and keeps the span of the text", () => {
    const text = "  Boil the water.\n\nLet it cool.\r\n \r\nDrink it.\n";
    const passages = splitPassages(text, { maxWords: 6 });
    expect(passages.map((p) => [p.text, p.words])).toEqual([
      ["Boil the water.\n\nLet it cool.", 6],
      ["Drink it.", 2],
    ]);
    for (const p of passages) expect(text.slice(p.start, p.end)).toBe(p.text);
    expect(passages.map((p) => p.index)).toEqual([0, 1]);
  });

  it("keeps a paragraph with single line breaks as one paragraph", () => {
    expect(splitPassages("one two\nthree four\nfive", { maxWords: 3 }).map((p) => p.text)).toEqual(["one two\nthree", "four\nfive"]);
  });

  it("cuts a long paragraph into windows with the overlap, and the last window ends at the last word", () => {
    const passages = splitPassages(`${words(3)}\n\n${words(10, 4)}`, { maxWords: 4, overlapWords: 1 });
    expect(passages.map((p) => p.text)).toEqual(["w1 w2 w3", "w4 w5 w6 w7", "w7 w8 w9 w10", "w10 w11 w12 w13"]);
  });

  it("refuses a limit or an overlap out of its range", () => {
    expect(() => splitPassages("a", { maxWords: 0 })).toThrow(RangeError);
    expect(() => splitPassages("a", { maxWords: 2.5 })).toThrow(RangeError);
    expect(() => splitPassages("a", { maxWords: 3, overlapWords: 3 })).toThrow(RangeError);
    expect(() => splitPassages("a", { overlapWords: -1 })).toThrow(RangeError);
  });

  it("covers each word one time with no overlap, and no passage has more than the limit, for random texts", () => {
    const r = random("text/split-passages");
    const gaps = ["\n\n", "\n", " ", " ", " ", "\r\n\r\n", " \t"];
    for (let run = 0; run < 300; run++) {
      const parts: string[] = [];
      const count = r.int(0, 40);
      for (let i = 0; i < count; i++) parts.push(r.pick(gaps), `x${String(i)}`);
      const text = parts.join("");
      const max = r.int(1, 8);
      const passages = splitPassages(text, { maxWords: max });
      const all = passages.flatMap((p) => p.text.split(/\s+/u));
      expect(all, JSON.stringify([text, max])).toEqual(text.split(/\s+/u).filter((w) => w !== ""));
      for (const p of passages) {
        expect(p.words).toBeLessThanOrEqual(max);
        expect(text.slice(p.start, p.end)).toBe(p.text);
      }
    }
  });
});

describe("splitPassages for rare texts", () => {
  it("divides a text with no spaces at its words, for Chinese, Japanese and Thai", () => {
    for (const sentence of ["東京都に住んでいます。", "我们明天去北京看朋友。", "ฉันรักภาษาไทยมาก"]) {
      const text = sentence.repeat(40);
      const passages = splitPassages(text, { maxWords: 20 });
      expect(passages.length, sentence).toBeGreaterThan(5);
      // The passages have each character of the text, and each passage but the last one is full.
      expect(passages.map((passage) => passage.text).join("")).toBe(text);
      for (const passage of passages.slice(0, -1)) expect(passage.words).toBe(20);
    }
  });

  it("keeps the punctuation with a word, and a run of a script with spaces as one word", () => {
    expect(splitPassages("「東京」へ。", { maxWords: 1 }).map((passage) => passage.text)).toEqual(["「東京」", "へ。"]);
    expect(splitPassages("see 東京 now", { maxWords: 2 }).map((passage) => passage.text)).toEqual(["see 東京", "now"]);
    expect(splitPassages("don't well-known https://example.com/a/b", { maxWords: 9 })[0]?.words).toBe(3);
    expect(splitPassages("。。。", { maxWords: 9 })).toHaveLength(1);
    expect(splitPassages("x".repeat(5000), { maxWords: 1 })).toHaveLength(1);
  });

  it("holds a paragraph of 200,000 words in one passage", () => {
    const passages = splitPassages("ab ".repeat(200_000), { maxWords: 1_000_000 });
    expect(passages.map((passage) => passage.words)).toEqual([200_000]);
  });
});
