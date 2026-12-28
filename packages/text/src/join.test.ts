import { seedOf } from "@mark1russell7/rigor-generators";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type JoinPart, joinPresent } from "./join.ts";

/** The parts of a drawn list: texts with white space and separators in them, and each absent value. */
const PART: fc.Arbitrary<JoinPart> = fc.oneof(
  fc.string({ maxLength: 4 }),
  fc.constantFrom<JoinPart>("", " ", "\n", " · ", "0", "false", false, null, undefined),
);
const PARTS = fc.array(PART, { maxLength: 8 });

describe("joinPresent", () => {
  it("joins the present parts with the separator, in their order", () => {
    expect(joinPresent(["3 files", undefined, false, null, "", "2 h ago"], " · ")).toBe("3 files · 2 h ago");
    expect(joinPresent(["b", "a"], ", ")).toBe("b, a");
  });

  it("puts no separator at the ends for an absent part there", () => {
    expect(joinPresent(["", "a", ""], ", ")).toBe("a");
    expect(joinPresent([undefined, "a", "b", undefined], "/")).toBe("a/b");
  });

  it("gives the empty text when no part is present", () => {
    expect(joinPresent([], ", ")).toBe("");
    expect(joinPresent([false, null, undefined, ""], ", ")).toBe("");
  });

  it("keeps a part of white space only, and the white space of each part", () => {
    expect(joinPresent([" a ", " ", "b"], "|")).toBe(" a | |b");
  });

  it("reads any iterable, one time", () => {
    function* lines(): Generator<JoinPart> {
      yield "first";
      yield false;
      yield "second";
    }
    expect(joinPresent(lines(), "\n")).toBe("first\nsecond");
    expect(joinPresent(new Set(["a", "", "b"]), "")).toBe("ab");
  });

  it("ignores each value that is not a text, for a caller with no types", () => {
    expect(joinPresent([0, 1, true, {}, ["x"], "a"] as never, ",")).toBe("a");
  });

  it("is the filter and the join of the copies, on seeded lists", async () => {
    await fc.assert(
      fc.property(PARTS, fc.string({ maxLength: 3 }), (parts, separator) => {
        expect(joinPresent(parts, separator)).toBe(parts.filter(Boolean).join(separator));
      }),
      { seed: seedOf("text/join/copies"), numRuns: 500 },
    );
  });

  it("does not change when absent parts go in at any place", async () => {
    await fc.assert(
      fc.property(PARTS, fc.nat(), fc.constantFrom<JoinPart>("", false, null, undefined), (parts, at, absent) => {
        const more = [...parts];
        more.splice(at % (parts.length + 1), 0, absent);
        expect(joinPresent(more, "|")).toBe(joinPresent(parts, "|"));
      }),
      { seed: seedOf("text/join/absent"), numRuns: 500 },
    );
  });

  it("gives the present parts back from a split, when no part has the separator", async () => {
    const present = fc.stringMatching(/^[a-z ]{1,4}$/);
    await fc.assert(
      fc.property(fc.array(present, { minLength: 1, maxLength: 8 }), (parts) => {
        expect(joinPresent(["", ...parts, undefined], "|").split("|")).toEqual(parts);
      }),
      { seed: seedOf("text/join/split"), numRuns: 500 },
    );
  });
});
