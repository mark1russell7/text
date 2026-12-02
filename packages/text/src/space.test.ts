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

  it("with the option controls, folds each control character as white space", () => {
    const nul = String.fromCharCode(0);
    const esc = String.fromCharCode(0x1b);
    const c1 = String.fromCharCode(0x85, 0x9f);
    expect(foldSpace(`a${nul}${nul}b`, { controls: true })).toBe("a b");
    expect(foldSpace(`${esc}[31mred${esc}[0m`, { controls: true })).toBe("[31mred [0m");
    expect(foldSpace(`x${c1}y${String.fromCharCode(0x7f)}z`, { controls: true })).toBe("x y z");
    expect(foldSpace(`${nul} \n ${nul}`, { controls: true })).toBe("");
    // With no option, a control character that is not white space stays.
    expect(foldSpace(`a${nul}b`)).toBe(`a${nul}b`);
  });

  // Each test string: with the option controls, the result has no control character, and a second fold changes nothing.
  it("with the option controls, gives one line with no control character", () => {
    for (const text of strings("foldSpace controls", 1000)) {
      const folded = foldSpace(text, { controls: true });
      expect(folded).not.toMatch(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]|^\s|\s$|\s\s/);
      expect(foldSpace(folded, { controls: true })).toBe(folded);
      expect(folded).toBe(foldSpace(text.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")));
    }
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
