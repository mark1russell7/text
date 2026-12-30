import { seedOf } from "@mark1russell7/rigor-generators";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { truncate } from "./length.ts";
import { graphemeCut, TEXT_MEMO_MAX, textMemo } from "./memo.ts";

describe("textMemo", () => {
  it("makes the value of a text one time, also for an empty text and an empty value", () => {
    const make = vi.fn((text: string) => text.trim());
    const memo = textMemo(make);
    expect([memo(" a "), memo(" a "), memo(""), memo(""), memo(" ")]).toEqual(["a", "a", "", "", ""]);
    expect(make.mock.calls.map(([text]) => text)).toEqual([" a ", "", " "]);
  });

  it("keeps the value undefined too", () => {
    const make = vi.fn((): undefined => undefined);
    const memo = textMemo(make);
    expect([memo("a"), memo("a")]).toEqual([undefined, undefined]);
    expect(make).toHaveBeenCalledTimes(1);
  });

  it("keeps `max` texts, and the text with the oldest use goes out first", () => {
    const make = vi.fn((text: string) => text.length);
    const memo = textMemo(make, { max: 2 });
    for (const text of ["a", "bb", "a", "ccc", "a", "bb"]) memo(text);
    expect(memo.size()).toBe(2);
    expect(make.mock.calls.map(([text]) => text)).toEqual(["a", "bb", "ccc", "bb"]);
  });

  it("keeps TEXT_MEMO_MAX texts with no options", () => {
    const memo = textMemo((text) => text.length);
    for (let i = 0; i <= TEXT_MEMO_MAX; i++) memo(String(i));
    expect(memo.size()).toBe(TEXT_MEMO_MAX);
  });

  it("keeps no value of a call that throws", () => {
    let bad = true;
    const memo = textMemo((text) => {
      if (bad) throw new RangeError(text);
      return text;
    });
    expect(() => memo("a")).toThrow(RangeError);
    expect(memo.size()).toBe(0);
    bad = false;
    expect(memo("a")).toBe("a");
  });

  it("keeps its limit when the function calls the memo, also with the same text", () => {
    let isInner = false;
    const memo = textMemo<string>(
      (text): string => {
        if (text === "ab") return memo("a") + memo("b");
        if (text === "again" && !isInner) {
          isInner = true;
          return `${memo("again")}!`;
        }
        return text;
      },
      { max: 2 },
    );
    expect(memo("ab")).toBe("ab");
    expect(memo("again")).toBe("again!");
    expect([memo("again"), memo("c"), memo("d"), memo("again")]).toEqual(["again!", "c", "d", "again"]);
    expect(memo.size()).toBe(2);
  });

  it("refuses a bad limit", () => {
    for (const max of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(() => textMemo((text) => text, { max })).toThrow(RangeError);
  });

  it("gives the value of the plain function for each text, stays in its limit and forgets the oldest use (property, seeded)", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 6 }), fc.array(fc.string({ maxLength: 2, unit: fc.constantFrom("a", "b", "\u0301") }), { maxLength: 60 }), (max, texts) => {
        const plain = (text: string): string => `${text.normalize("NFC")}|${String(text.length)}`;
        const make = vi.fn(plain);
        const memo = textMemo(make, { max });
        // The model of the memory: the texts from the oldest use to the newest use.
        let uses: string[] = [];
        for (const text of texts) {
          const starts = make.mock.calls.length;
          expect(memo(text)).toBe(plain(text));
          expect(make.mock.calls.length - starts).toBe(uses.includes(text) ? 0 : 1);
          uses = [...uses.filter((use) => use !== text), text].slice(-max);
          expect(memo.size()).toBe(uses.length);
        }
      }),
      { seed: seedOf("text/memo/plain"), numRuns: 500 },
    );
  });
});

describe("graphemeCut", () => {
  const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";

  it("gives the text of `truncate` for each text, at the first call and at the next (property, seeded)", async () => {
    const unit = fc.constantFrom("a", " ", family, "e\u0301", "\u{1F1E9}\u{1F1EA}", "\uD800", "\r\n");
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 6 }), fc.array(fc.string({ unit, maxLength: 9 }), { maxLength: 12 }), (length, texts) => {
        const cut = graphemeCut(length, { max: 3 });
        for (const text of texts) {
          const want = truncate(text, length, { unit: "grapheme" });
          expect([cut(text), cut(text)]).toEqual([want, want]);
        }
      }),
      { seed: seedOf("text/memo/cut"), numRuns: 300 },
    );
  });

  it("counts graphemes, not code units", () => {
    const cut = graphemeCut(5);
    expect(cut(family.repeat(5))).toBe(family.repeat(5));
    expect(cut(family.repeat(6))).toBe(`${family.repeat(4)}…`);
  });

  it("refuses a bad limit of the memo and a bad length, before the first text", () => {
    expect(() => graphemeCut(5, { max: 0 })).toThrow(RangeError);
    for (const length of [1.5, -1, Infinity, Number.NaN]) expect(() => graphemeCut(length)).toThrow(RangeError);
  });
});
