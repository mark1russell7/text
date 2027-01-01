import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { strings } from "../test/strings.ts";
import { textLinks } from "./links.ts";

const urls = (text: string): string[] => textLinks(text).map((link) => link.url);

describe("textLinks", () => {
  it("finds each link with its place in the text", () => {
    const text = "See https://example.com/a and http://example.org/b?x=1&y=2#top here";
    expect(textLinks(text)).toEqual([
      { url: "https://example.com/a", start: 4, end: 25 },
      { url: "http://example.org/b?x=1&y=2#top", start: 30, end: 62 },
    ]);
    for (const link of textLinks(text)) expect(text.slice(link.start, link.end)).toBe(link.url);
  });

  it("leaves the punctuation of a sentence out of a link", () => {
    for (const mark of [".", ",", ":", ";", "!", "?", "'", "*", "_", "~", "...", "?!", ".'", ",*"]) {
      expect(urls(`Open https://example.com/a/b-1${mark} then`)).toEqual(["https://example.com/a/b-1"]);
      expect(urls(`Open https://example.com/a/b-1${mark}`)).toEqual(["https://example.com/a/b-1"]);
    }
    expect(urls("Is it https://example.com/a?b=1?")).toEqual(["https://example.com/a?b=1"]);
    expect(urls("The board (/a/board/) and https://example.com/a.html.")).toEqual(["https://example.com/a.html"]);
  });

  it("keeps a closing bracket only when the link has its opening bracket", () => {
    expect(urls("(see https://example.com/a)")).toEqual(["https://example.com/a"]);
    expect(urls("[the page](https://example.com/a)")).toEqual(["https://example.com/a"]);
    expect(urls("https://en.wikipedia.org/wiki/Kind_(type)")).toEqual(["https://en.wikipedia.org/wiki/Kind_(type)"]);
    expect(urls("(https://en.wikipedia.org/wiki/Kind_(type)).")).toEqual(["https://en.wikipedia.org/wiki/Kind_(type)"]);
    expect(urls("{https://example.com/a}, [https://example.com/b]")).toEqual(["https://example.com/a", "https://example.com/b"]);
    expect(urls("https://example.com/a[0]")).toEqual(["https://example.com/a[0]"]);
  });

  it("ends a link at white space, angle brackets, double quotes and backticks", () => {
    expect(urls("<https://example.com/a>")).toEqual(["https://example.com/a"]);
    expect(urls('"https://example.com/a"')).toEqual(["https://example.com/a"]);
    expect(urls("`https://example.com/a`")).toEqual(["https://example.com/a"]);
    expect(urls("https://example.com/a\nhttps://example.com/b\thttps://example.com/c")).toEqual([
      "https://example.com/a",
      "https://example.com/b",
      "https://example.com/c",
    ]);
  });

  it("finds no link without a scheme, inside a word or without a host", () => {
    expect(textLinks("")).toEqual([]);
    expect(textLinks("example.com/a and /a/hub/ and ftp://example.com")).toEqual([]);
    expect(textLinks("xhttps://example.com and _http://example.com")).toEqual([]);
    expect(textLinks("https:// and https://. and https://)")).toEqual([]);
  });

  it("leaves a typographic quote and an ellipsis at the end out of a link", () => {
    for (const mark of ["\u2019", "\u201d", "\u00bb", "\u203a", "\u201c", "\u2018", "\u00ab", "\u2026", ".\u201d"]) {
      expect(urls(`\u201chttps://example.com/a${mark} then`), mark).toEqual(["https://example.com/a"]);
    }
    expect(urls("https://example.com/it\u2019s")).toEqual(["https://example.com/it\u2019s"]);
  });

  it("ends a link at the punctuation of Chinese and Japanese, also with no space after it", () => {
    for (const mark of ["\u3002", "\u3001", "\uff0c", "\uff01", "\uff1f", "\uff1b", "\uff1a", "\uff09", "\u300d", "\u300b", "\u3011"]) {
      expect(urls(`\u89c1https://example.com/a${mark}`), mark).toEqual(["https://example.com/a"]);
      expect(urls(`\u89c1 https://example.com/a${mark}\u7136\u540e`), mark).toEqual(["https://example.com/a"]);
    }
  });

  it("keeps the letters and the numerals that stand in the block of the punctuation", () => {
    for (const url of ["https://ja.wikipedia.org/wiki/佐々木", "https://example.com/〆切", "https://example.com/二〇二七", "https://example.com/〡〼"]) {
      expect(urls(`${url}。`)).toEqual([url]);
    }
  });

  it("keeps an entity reference at the end, and finds no link with no scheme, unlike GitHub Flavored Markdown", () => {
    expect(urls("https://example.com/?a=1&amp;")).toEqual(["https://example.com/?a=1&amp"]);
    expect(urls("www.example.com")).toEqual([]);
  });

  it("accepts a scheme with capital letters, and characters of other scripts", () => {
    expect(urls("HTTPS://Example.com/A")).toEqual(["HTTPS://Example.com/A"]);
    expect(urls("https://例え.jp/日本😀.")).toEqual(["https://例え.jp/日本😀"]);
  });

  it("finds a clean link inside any punctuation of a sentence, for 1,500 seeded links", () => {
    const r = random("text/links-clean");
    const pathParts = ["a", "Z", "0", "-", "/", ".", "_", "~", "%20", "?q=1", "&b=2", "#top", "é", "😀", "(x)", "[1]"];
    const before = ["", " ", "(", "[", "<", '"', "'", "*", "see "];
    const after = ["", " ", ".", ",", ":", ";", "!", "?", "'", '"', ")", "]", "}", ">", "*", "_", "~", "\n"];
    for (let n = 0; n < 1500; n++) {
      // A path that ends with a letter, a digit, a slash or a closed bracket: no rule trims it.
      const path = Array.from({ length: r.int(0, 6) }, () => r.pick(pathParts)).join("") + r.pick(["a", "9", "/", "(x)", "[1]"]);
      const url = `${r.pick(["http", "https"])}://example.com/${path}`;
      const tail = Array.from({ length: r.int(0, 3) }, () => r.pick(after)).join("");
      const text = `${r.pick(before)}${url}${tail} more`;
      expect(urls(text)).toEqual([url]);
    }
  });

  it("gives ordered links with no overlap, no trailing punctuation and no unmatched closing bracket, for 1,500 seeded texts", () => {
    const r = random("text/links-texts");
    for (const text of strings("text/links-texts", 1500)) {
      const cut = r.int(0, text.length);
      const mixed = `${text.slice(0, cut)}${r.pick(["https://", "http://", " https://e.x/", "(https://e.x/"])}${text.slice(cut)}`;
      let last = 0;
      for (const link of textLinks(mixed)) {
        expect(mixed.slice(link.start, link.end)).toBe(link.url);
        expect(link.start).toBeGreaterThanOrEqual(last);
        last = link.end;
        expect(link.url).toMatch(/^https?:\/\/[^\s<>"`]+$/i);
        expect(".,:;!?'*_~").not.toContain(link.url.at(-1));
        for (const [closing, opening] of [[")", "("], ["]", "["], ["}", "{"]] as const) {
          if (link.url.endsWith(closing)) expect(link.url.split(closing).length).toBeLessThanOrEqual(link.url.split(opening).length);
        }
      }
    }
  });

  // The growth gate in CI has the time of this text.
  it("trims a long run of closing brackets", () => {
    const text = `https://example.com/a${")".repeat(200_000)}`;
    expect(urls(text)).toEqual(["https://example.com/a"]);
  });
});
