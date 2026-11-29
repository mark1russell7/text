import { describe, expect, it } from "vitest";
import { strings } from "../test/strings.ts";
import { foldSpace } from "./space.ts";

describe("foldSpace", () => {
  it("folds each run of white space to one space and trims the ends", () => {
    expect(foldSpace("  two   words  ")).toBe("two words");
    expect(foldSpace("a\tb\r\nc\nd")).toBe("a b c d");
    expect(foldSpace("no break em　ideographic")).toBe("no break em ideographic");
    expect(foldSpace("﻿mark")).toBe("mark");
  });

  it("gives the empty text for a text of white space only", () => {
    expect(foldSpace("")).toBe("");
    expect(foldSpace(" \t\r\n ")).toBe("");
  });

  it("does not change the letters or their Unicode form", () => {
    expect(foldSpace("Café ZOO")).toBe("Café ZOO");
    expect(foldSpace("a​b")).toBe("a​b");
  });

  // Each test string: the result is the words of the text, joined by one space, and a second fold changes nothing.
  it("keeps the words in their sequence and folds only one time", () => {
    for (const text of strings("foldSpace", 1000)) {
      const folded = foldSpace(text);
      expect(folded).toBe(text.split(/\s+/).filter((word) => word !== "").join(" "));
      expect(foldSpace(folded)).toBe(folded);
      expect(folded).not.toMatch(/^\s|\s$|\s\s|[^\S ]/);
    }
  });
});
