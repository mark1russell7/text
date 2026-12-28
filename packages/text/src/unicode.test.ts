import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CLOUDEVENTS_STRING_PATTERN, EXACT_TEXT_PATTERN, utf8Size } from "./unicode.ts";

// A fixed seed: each run draws the same texts, so a change of a result is a change of the code.
const SEED = 20261222;

// Each code unit is possible, also a lone surrogate. The edges of the UTF-8 sizes come often.
const unit = fc.oneof(fc.nat(0xffff), fc.constantFrom(0x7f, 0x80, 0x7ff, 0x800, 0xd7ff, 0xd800, 0xdbff, 0xdc00, 0xdfff, 0xe000, 0xffff));
const anyText = fc.array(unit, { maxLength: 40 }).map((units) => String.fromCharCode(...units));

const string = new RegExp(CLOUDEVENTS_STRING_PATTERN, "u");
const exact = new RegExp(EXACT_TEXT_PATTERN, "u");

/** This function tells if CloudEvents 1.0 refuses a code point in a String. It follows the text of the standard. */
function refused(point: number): boolean {
  if (point <= 0x1f || (point >= 0x7f && point <= 0x9f)) return true;
  if (point >= 0xd800 && point <= 0xdfff) return true;
  return (point >= 0xfdd0 && point <= 0xfdef) || (point & 0xfffe) === 0xfffe;
}

describe("utf8Size", () => {
  it.each([
    ["", 0],
    ["a", 1],
    ["\u007f", 1],
    ["\u0080", 2],
    ["é", 2],
    ["\u07ff", 2],
    ["\u0800", 3],
    ["€", 3],
    ["\uffff", 3],
    ["\u{10000}", 4],
    ["😀", 4],
    ["a😀b", 6],
    ["\ud83d", 3],
    ["\ude00\ud83d", 6],
  ])("gives the bytes of %j", (text, size) => {
    expect(utf8Size(text)).toBe(size);
  });

  it("agrees with TextEncoder on each text, also with lone surrogates", async () => {
    await fc.assert(
      fc.property(anyText, (text) => {
        expect(utf8Size(text)).toBe(new TextEncoder().encode(text).length);
      }),
      { seed: SEED, numRuns: 2000 },
    );
  });
});

describe("CLOUDEVENTS_STRING_PATTERN", () => {
  it("agrees with the rule of the standard on each code point of Unicode", () => {
    const wrong: number[] = [];
    for (let point = 0; point <= 0x10ffff; point += 1) {
      if (string.test(String.fromCodePoint(point)) === refused(point)) wrong.push(point);
    }
    expect(wrong).toEqual([]);
  });

  it("accepts the empty text, spaces at the ends and a surrogate pair", () => {
    for (const text of ["", " ", " a ", "a b", "😀"]) expect(string.test(text)).toBe(true);
  });

  it("refuses a text with one bad code point at each place", () => {
    for (const text of ["\u0000ab", "a\tb", "ab\n", "a\ud83d", "\ude00a", "a\ufffeb"]) expect(string.test(text)).toBe(false);
  });
});

describe("EXACT_TEXT_PATTERN", () => {
  it("accepts a text of one character and white space between characters", () => {
    for (const text of ["a", "é", "😀", "a b", "a\u00a0b"]) expect(exact.test(text)).toBe(true);
  });

  it("refuses the empty text and white space at the ends", () => {
    for (const text of ["", " ", " a", "a ", "\u00a0a", "a\u2003", "a\n"]) expect(exact.test(text)).toBe(false);
  });

  it("is a String of CloudEvents that is not empty and that a trim does not change", async () => {
    await fc.assert(
      fc.property(fc.oneof(anyText, fc.string({ unit: fc.constantFrom(" ", "a", "\u00a0", "😀", "\t"), maxLength: 5 })), (text) => {
        expect(exact.test(text)).toBe(string.test(text) && text !== "" && text.trim() === text);
      }),
      { seed: SEED, numRuns: 2000 },
    );
  });
});
