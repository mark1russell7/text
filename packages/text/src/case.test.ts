import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { strings } from "../test/strings.ts";
import { camelCase, caseWords, kebabCase, lowerFirst, pascalCase, sentenceCase, snakeCase, titleCase, upperFirst } from "./case.ts";

describe("caseWords", () => {
  const cases: readonly (readonly [string, readonly string[]])[] = [
    ["", []],
    ["--_ .", []],
    ["foo", ["foo"]],
    ["fooBar", ["foo", "Bar"]],
    ["FooBar", ["Foo", "Bar"]],
    ["foo-bar_baz qux.quux/x", ["foo", "bar", "baz", "qux", "quux", "x"]],
    ["__foo--bar__", ["foo", "bar"]],
    ["HTMLParser", ["HTML", "Parser"]],
    ["parseHTML", ["parse", "HTML"]],
    ["HTML", ["HTML"]],
    ["userIDOfX", ["user", "ID", "Of", "X"]],
    ["sha256Hash", ["sha256", "Hash"]],
    ["SHA256Hash", ["SHA256", "Hash"]],
    ["v2-beta3", ["v2", "beta3"]],
    ["2FA", ["2", "FA"]],
    ["élanÉtéÜBERMut", ["élan", "Été", "ÜBER", "Mut"]],
    // A mark is a part of its letter: e and U+0301, then a capital letter
    ["cafe\u0301Bar", ["cafe\u0301", "Bar"]],
    ["E\u0301TE\u0301Bar", ["E\u0301TE\u0301", "Bar"]],
    // A script with no case has no change of case
    ["日本語-テスト", ["日本語", "テスト"]],
    ["\u{10428}\u{10400}\u{10428}", ["\u{10428}", "\u{10400}\u{10428}"]],
  ];
  for (const [name, words] of cases) {
    it(`${JSON.stringify(name)} gives ${JSON.stringify(words)}`, () => {
      expect(caseWords(name)).toEqual(words);
    });
  }

  it("keeps each letter, mark and digit in its order, on 2000 seeded texts", () => {
    for (const text of [...strings("text/case/words", 1000), ...names("text/case/word-names", 1000)]) {
      expect(caseWords(text).join(""), JSON.stringify(text)).toBe(text.replace(/[^\p{L}\p{M}\p{N}]/gu, ""));
      for (const word of caseWords(text)) expect(caseWords(word), JSON.stringify(text)).toEqual([word]);
    }
  });

  it("reads a long run of capital letters, and of marks", () => {
    expect(caseWords("A".repeat(200_000) + "b")).toEqual(["A".repeat(199_999), "Ab"]);
    const marks = `a${"\u0301".repeat(200_000)}`;
    expect(caseWords(marks)).toEqual([marks]);
  });
});

/** The pieces of a seeded name: words in each case, acronyms, digits, separators and letters of other scripts. */
const PIECES: readonly string[] = ["foo", "bar", "Baz", "Id", "HTML", "URL", "x", "Q", "2", "v10", "é", "É", "\u{10428}", "日本", "-", "_", " ", ".", "--"];

function names(seed: string, count: number): string[] {
  const r = random(seed);
  return Array.from({ length: count }, () => Array.from({ length: r.int(0, 8) }, () => r.pick(PIECES)).join(""));
}

describe("the cases of a name", () => {
  const cases = [
    { name: "HTMLParser_v2", camel: "htmlParserV2", pascal: "HtmlParserV2", kebab: "html-parser-v2", snake: "html_parser_v2", title: "HTML Parser V2", sentence: "HTML parser v2" },
    { name: "release-notes", camel: "releaseNotes", pascal: "ReleaseNotes", kebab: "release-notes", snake: "release_notes", title: "Release Notes", sentence: "Release notes" },
    { name: "releaseNotes", camel: "releaseNotes", pascal: "ReleaseNotes", kebab: "release-notes", snake: "release_notes", title: "Release Notes", sentence: "Release notes" },
    { name: " userID ", camel: "userId", pascal: "UserId", kebab: "user-id", snake: "user_id", title: "User ID", sentence: "User ID" },
    { name: "MAX_SIZE", camel: "maxSize", pascal: "MaxSize", kebab: "max-size", snake: "max_size", title: "MAX SIZE", sentence: "MAX SIZE" },
    { name: "--", camel: "", pascal: "", kebab: "", snake: "", title: "", sentence: "" },
  ];
  for (const { name, ...want } of cases) {
    it(`gives each case of ${JSON.stringify(name)}`, () => {
      expect({ camel: camelCase(name), pascal: pascalCase(name), kebab: kebabCase(name), snake: snakeCase(name), title: titleCase(name), sentence: sentenceCase(name) }).toEqual(want);
    });
  }

  it("goes from each case to each other case with no change of the words, on 1000 seeded names", () => {
    const r = random("text/case/round-trip");
    const letters = "abcdefghijklmnopqrstuvwxyz";
    // A word has two letters or more: the capital letters of two one-letter words look like an acronym
    const word = (): string => Array.from({ length: r.int(2, 6) }, () => letters[r.int(0, 25)]).join("") + r.pick(["", "", "7", "42"]);
    const to = { camelCase, pascalCase, kebabCase, snakeCase, titleCase, sentenceCase };
    for (let index = 0; index < 1000; index += 1) {
      const words = Array.from({ length: r.int(1, 5) }, word);
      for (const [from, make] of Object.entries(to)) {
        const name = make(words.join(" "));
        expect(caseWords(name).map((each) => each.toLowerCase()), `${from}: ${name}`).toEqual(words);
        for (const next of Object.values(to)) expect(next(name)).toBe(next(words.join(" ")));
      }
    }
  });

  it("gives a kebab or snake name back as it is, on 2000 seeded names", () => {
    for (const name of names("text/case/twice", 2000)) {
      expect(kebabCase(kebabCase(name))).toBe(kebabCase(name));
      expect(snakeCase(snakeCase(name))).toBe(snakeCase(name));
      expect(kebabCase(name).replace(/-/g, "_")).toBe(snakeCase(name));
    }
  });
});

describe("upperFirst and lowerFirst", () => {
  it("change only the first letter", () => {
    expect(upperFirst("two words")).toBe("Two words");
    expect(upperFirst("Two")).toBe("Two");
    expect(upperFirst("")).toBe("");
    expect(upperFirst("1 a")).toBe("1 a");
    expect(upperFirst("état")).toBe("État");
    expect(lowerFirst("Two Words")).toBe("two Words");
    expect(lowerFirst("")).toBe("");
    expect(lowerFirst("A")).toBe("a");
    expect(lowerFirst("A cat")).toBe("a cat");
  });

  it("read a letter above U+FFFF as one letter", () => {
    expect(upperFirst("\u{10428}x")).toBe("\u{10400}x");
    expect(lowerFirst("\u{10400}x")).toBe("\u{10428}x");
  });

  it("lowerFirst keeps a text that starts with two capital letters", () => {
    expect(lowerFirst("HTML text")).toBe("HTML text");
    expect(lowerFirst("ID")).toBe("ID");
  });
});
